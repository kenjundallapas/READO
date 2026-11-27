// =====================================================================
//  Data layer: talks to the Supabase database (or the demo data).
//  Every "source" has the same functions, so the rest of the app
//  does not care where the data comes from.
// =====================================================================
window.ReadoData = (function () {
  'use strict';
  const CFG = window.READO_CONFIG;
  const LS_DB = 'reado-db-settings';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I so kids don't mix them up

  function cleanUrl(url) { return String(url || '').trim().replace(/\/+$/, ''); }

  function getDbSettings() {
    if (CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) {
      return { url: cleanUrl(CFG.SUPABASE_URL), key: CFG.SUPABASE_ANON_KEY.trim(), fromFile: true };
    }
    try {
      const saved = JSON.parse(localStorage.getItem(LS_DB) || 'null');
      if (saved && saved.url && saved.key) return { url: saved.url, key: saved.key, fromFile: false };
    } catch (e) { /* ignore broken settings */ }
    return null;
  }
  function saveDbSettings(url, key) { localStorage.setItem(LS_DB, JSON.stringify({ url: cleanUrl(url), key: String(key).trim() })); }
  function clearDbSettings() { localStorage.removeItem(LS_DB); }

  function makeCode() {
    const bytes = new Uint8Array(6);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    let code = '';
    for (let i = 0; i < bytes.length; i++) code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    return code;
  }

  // Turns technical database errors into plain-language messages
  function friendlyError(err) {
    const msg = (err && (err.message || err.error_description || err.msg)) || String(err);
    const code = err && err.code;
    if (/Invalid login credentials/i.test(msg)) return new Error('Wrong email or password. Please try again.');
    if (/Email not confirmed/i.test(msg)) return new Error('Please confirm your email first. Open the confirmation link we sent to your inbox.');
    if (/already registered|already been registered/i.test(msg)) return new Error('This email already has an account. Tap "Sign in" instead.');
    if (/Password should be/i.test(msg)) return new Error('Your password must be at least 6 characters.');
    if (/rate limit/i.test(msg)) return new Error('Too many tries. Please wait a few minutes and try again.');
    if (/Invalid API key|No API key|apikey/i.test(msg)) return new Error('The database key is not correct. Copy the "anon public" key again from Supabase.');
    if (code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || /does not exist|Could not find the (table|function)/i.test(msg)) {
      return new Error('Your database is not set up yet. Run the file supabase/schema.sql in the Supabase SQL Editor (see README, Step 2).');
    }
    if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(msg)) return new Error('Cannot reach the database. Check your internet connection and the Project URL.');
    if (code === '42501') return new Error('You do not have permission to do that.');
    return new Error(msg);
  }

  function requireLibrary() {
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error('Could not load the database library. Check your internet connection, then reload the page.');
    }
  }

  // Checks that the URL + key work and that schema.sql was run
  async function testConnection(url, key) {
    url = cleanUrl(url);
    if (!/^https:\/\/[^\s]+$/i.test(url)) throw new Error('The Project URL should start with https:// (example: https://abcd1234.supabase.co).');
    if (!key || key.length < 20) throw new Error('Please paste the full anon public key.');
    requireLibrary();
    const client = window.supabase.createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const res = await client.rpc('is_valid_class', { p_code: 'TEST00' });
    if (res.error) throw friendlyError(res.error);
  }

  // ------------------------------------------------------------------
  //  Real database (Supabase)
  // ------------------------------------------------------------------
  function createSupabaseSource(settings) {
    requireLibrary();
    const client = window.supabase.createClient(settings.url, settings.key);
    return {
      mode: 'supabase',
      settings: settings,
      async getUser() {
        const res = await client.auth.getSession();
        return res.data && res.data.session ? res.data.session.user : null;
      },
      async signIn(email, password) {
        const res = await client.auth.signInWithPassword({ email: email, password: password });
        if (res.error) throw friendlyError(res.error);
        return res.data.user;
      },
      async signUp(email, password, name) {
        const res = await client.auth.signUp({ email: email, password: password, options: { data: { full_name: name } } });
        if (res.error) throw friendlyError(res.error);
        return { user: res.data.user, needsConfirm: !res.data.session };
      },
      async signOut() { await client.auth.signOut(); },
      async listClasses() {
        const res = await client.from('classes').select('code,name,created_at').order('created_at', { ascending: true });
        if (res.error) throw friendlyError(res.error);
        return res.data || [];
      },
      async createClass(name) {
        for (let i = 0; i < 5; i++) {
          const res = await client.from('classes').insert({ code: makeCode(), name: name }).select('code,name,created_at').single();
          if (!res.error) return res.data;
          if (res.error.code !== '23505') throw friendlyError(res.error); // 23505 = code already used, try another
        }
        throw new Error('Could not create a class code. Please try again.');
      },
      async deleteClass(code) {
        const res = await client.from('classes').delete().eq('code', code);
        if (res.error) throw friendlyError(res.error);
      },
      async getAttempts(code) {
        const all = [];
        const PAGE = 1000; // Supabase returns at most 1000 rows per request
        for (let from = 0; ; from += PAGE) {
          const res = await client.from('attempts').select('*').eq('class_code', code)
            .order('played_at', { ascending: true }).range(from, from + PAGE - 1);
          if (res.error) throw friendlyError(res.error);
          all.push.apply(all, res.data || []);
          if (!res.data || res.data.length < PAGE) break;
        }
        return all;
      },
      async deleteStudent(code, studentId) {
        const res = await client.from('attempts').delete().eq('class_code', code).eq('student_id', studentId);
        if (res.error) throw friendlyError(res.error);
      }
    };
  }

  // ------------------------------------------------------------------
  //  Demo (sample data in memory, nothing is saved)
  // ------------------------------------------------------------------
  function createDemoSource() {
    const db = window.ReadoDemo.build();
    const user = { email: 'demo.teacher@reado.app', user_metadata: { full_name: "Ma'am Liza" } };
    return {
      mode: 'demo',
      settings: null,
      async getUser() { return user; },
      async signIn() { return user; },
      async signUp() { return { user: user, needsConfirm: false }; },
      async signOut() { },
      async listClasses() { return db.classes.map(function (c) { return Object.assign({}, c); }); },
      async createClass(name) {
        const c = { code: makeCode(), name: name, created_at: new Date().toISOString() };
        db.classes.push(c);
        return c;
      },
      async deleteClass(code) {
        db.classes = db.classes.filter(function (c) { return c.code !== code; });
        db.attempts = db.attempts.filter(function (a) { return a.class_code !== code; });
      },
      async getAttempts(code) { return db.attempts.filter(function (a) { return a.class_code === code; }); },
      async deleteStudent(code, studentId) {
        db.attempts = db.attempts.filter(function (a) { return !(a.class_code === code && a.student_id === studentId); });
      }
    };
  }

  return {
    getDbSettings: getDbSettings,
    saveDbSettings: saveDbSettings,
    clearDbSettings: clearDbSettings,
    testConnection: testConnection,
    createSupabaseSource: createSupabaseSource,
    createDemoSource: createDemoSource
  };
})();
