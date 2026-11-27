// =====================================================================
//  READO Teacher Dashboard - main app
//  Screens: Setup -> Sign in -> Dashboard (Overview, Learners,
//  Questions, Classes). All text is escaped before it is shown.
// =====================================================================
(function () {
  'use strict';
  const CFG = window.READO_CONFIG;
  const A = window.ReadoAnalytics;
  const D = window.ReadoData;
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };

  // Minimalist SVG line icons (no emojis)
  const ICONS = {
    moon: '<svg class="ico" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    sun: '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>',
    users: '<svg class="ico" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    calendar: '<svg class="ico" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    target: '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
    alert: '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>',
    search: '<svg class="ico" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>',
    copy: '<svg class="ico" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    download: '<svg class="ico" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    plus: '<svg class="ico" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    trash: '<svg class="ico" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    check: '<svg class="ico ico-good" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>',
    x: '<svg class="ico ico-bad" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    clock: '<svg class="ico ico-muted" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    play: '<svg class="ico ico-primary" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    logout: '<svg class="ico" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>'
  };
  function ico(name) { return ICONS[name] || ''; }

  const state = {
    source: null,
    user: null,
    classes: [],
    code: null,
    rows: [],
    data: A.analyze([]),
    tab: 'overview',
    authTab: 'signin',
    filter: { status: 'all', q: '', sort: 'attention' },
    loading: false,
    lastUpdated: null,
    timer: null
  };
  let confirmResolver = null;
  let toastTimer = null;

  // ------------------------------------------------------------------
  //  Small helpers
  // ------------------------------------------------------------------
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct(x) { return x == null ? '—' : Math.round(x * 100) + '%'; }
  function fmtTime(sec) {
    if (!sec && sec !== 0) return '—';
    return sec < 60 ? sec.toFixed(1) + 's' : Math.floor(sec / 60) + 'm ' + Math.round(sec % 60) + 's';
  }
  function ago(d) {
    if (!d) return 'never';
    const s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return 'just now';
    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
    if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
    if (s < 86400 * 30) return rtf.format(-Math.round(s / 86400), 'day');
    return d.toLocaleDateString();
  }
  function scoreClass(x) { return x == null ? 'muted' : x >= 0.75 ? 'good' : x >= 0.5 ? 'warn' : 'bad'; }
  function today() { return new Date().toISOString().slice(0, 10); }
  function currentClass() { return state.classes.find(function (c) { return c.code === state.code; }) || null; }
  function findStudent(id) { return state.data.students.find(function (s) { return s.id === id; }) || null; }
  function teacherName() {
    const u = state.user || {};
    return (u.user_metadata && u.user_metadata.full_name) || (u.email ? u.email.split('@')[0] : 'Teacher');
  }
  function greet() {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  }

  function toast(msg, type) {
    const el = $('#toast');
    el.textContent = msg;
    el.className = 'toast' + (type === 'error' ? ' error' : '');
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, type === 'error' ? 6000 : 3000);
  }
  function showMsg(sel, text) { const el = $(sel); el.textContent = text; el.hidden = false; }
  function hideMsg(sel) { $(sel).hidden = true; }
  function setBusy(btn, busy, label) {
    if (!btn) return;
    if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || 'Please wait...'; btn.disabled = true; }
    else { if (btn.dataset.label) btn.textContent = btn.dataset.label; btn.disabled = false; }
  }
  function show(view) {
    ['setup', 'auth', 'main'].forEach(function (v) { $('#view-' + v).hidden = v !== view; });
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------
  //  Theme (light by default, dark optional)
  // ------------------------------------------------------------------
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('reado-theme', theme);
    $$('[data-action="theme"]').forEach(function (b) {
      b.innerHTML = theme === 'dark' ? ico('sun') : ico('moon');
      b.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1e293b' : '#2563eb');
  }

  // ------------------------------------------------------------------
  //  Start-up
  // ------------------------------------------------------------------
  async function init() {
    applyTheme(localStorage.getItem('reado-theme') || 'light');
    bindEvents();
    try {
      if (localStorage.getItem('reado-demo') === '1') { await startDemo(true); return; }
      const settings = D.getDbSettings();
      if (!settings) { show('setup'); return; }
      state.source = D.createSupabaseSource(settings);
      const user = await state.source.getUser();
      if (!user) { showAuth(); return; }
      await enterApp(user);
    } catch (err) {
      console.error(err);
      show('setup');
      showMsg('#setup-error', err.message);
    }
  }

  function showAuth() { show('auth'); setAuthTab('signin'); }

  function setAuthTab(tab) {
    state.authTab = tab;
    $$('.seg-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === tab); });
    $$('[data-only="signup"]').forEach(function (el) { el.hidden = tab !== 'signup'; });
    $('#auth-submit').textContent = tab === 'signup' ? 'Create my account' : 'Sign in';
    $('#auth-form').password.setAttribute('autocomplete', tab === 'signup' ? 'new-password' : 'current-password');
    hideMsg('#auth-error');
  }

  async function startDemo(silent) {
    localStorage.setItem('reado-demo', '1');
    state.source = D.createDemoSource();
    const user = await state.source.getUser();
    await enterApp(user);
    if (!silent) toast('Demo mode: sample learners only. Nothing is saved.');
  }

  async function enterApp(user) {
    state.user = user;
    show('main');
    $('#demo-banner').hidden = state.source.mode !== 'demo';
    renderAll();
    try { await loadClasses(); }
    catch (err) { toast(err.message, 'error'); }
    clearInterval(state.timer);
    state.timer = setInterval(autoRefresh, Math.max(15, CFG.AUTO_REFRESH_SECONDS || 60) * 1000);
  }

  async function loadClasses(preferCode) {
    state.classes = await state.source.listClasses();
    const saved = preferCode || localStorage.getItem('reado-class');
    state.code = state.classes.some(function (c) { return c.code === saved; }) ? saved : (state.classes[0] ? state.classes[0].code : null);
    renderClassSelect();
    if (!state.code) {
      state.rows = [];
      state.data = A.analyze([]);
      renderAll();
      switchTab('classes');
      return;
    }
    localStorage.setItem('reado-class', state.code);
    await loadData();
  }

  async function loadData(silent, manual) {
    if (!state.code || state.loading) return;
    const code = state.code;
    state.loading = true;
    spin(true);
    if (!state.lastUpdated && !silent) $('#tab-overview').innerHTML = '<div class="loading">Loading your class...</div>';
    try {
      const rows = await state.source.getAttempts(code);
      if (code === state.code) {
        state.rows = rows;
        state.data = A.analyze(rows);
        state.lastUpdated = new Date();
        renderAll();
        if (manual) toast('Dashboard updated.');
      }
    } catch (err) {
      if (!silent) toast(err.message, 'error');
    } finally {
      state.loading = false;
      spin(false);
      if (code !== state.code) loadData();
    }
  }

  function autoRefresh() {
    if (!state.source || state.source.mode === 'demo' || !state.user) return;
    if (document.visibilityState !== 'visible' || !$('#modal').hidden) return;
    loadData(true);
  }

  function spin(on) { $$('[data-action="refresh"]').forEach(function (b) { b.classList.toggle('spinning', on); }); }

  function selectClass(code) {
    if (!code || code === state.code) return;
    state.code = code;
    localStorage.setItem('reado-class', code);
    state.rows = [];
    state.data = A.analyze([]);
    state.lastUpdated = null;
    state.filter.status = 'all';
    renderClassSelect();
    renderAll();
    loadData();
  }

  // ------------------------------------------------------------------
  //  Events (one listener for the whole page)
  // ------------------------------------------------------------------
  function bindEvents() {
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('input', function (e) {
      if (e.target.id === 'student-search') { state.filter.q = e.target.value; renderStudentGrid(); }
    });
    document.addEventListener('change', function (e) {
      if (e.target.id === 'class-select') selectClass(e.target.value);
      if (e.target.id === 'student-sort') { state.filter.sort = e.target.value; renderStudentGrid(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') autoRefresh(); });
  }

  function onClick(e) {
    if (e.target === $('#modal')) { closeModal(); return; }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const id = el.dataset.id;
    switch (el.dataset.action) {
      case 'theme': applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); break;
      case 'start-demo': startDemo(false); break;
      case 'exit-demo': localStorage.removeItem('reado-demo'); location.reload(); break;
      case 'db-reset': resetDb(); break;
      case 'auth-tab': setAuthTab(el.dataset.tab); break;
      case 'tab': switchTab(el.dataset.tab); break;
      case 'refresh': loadData(false, true); break;
      case 'help': openHelp(el.dataset.topic || 'guide'); break;
      case 'open-student': openStudent(id); break;
      case 'filter-status': state.filter.status = el.dataset.status; renderStatusChips(); renderStudentGrid(); break;
      case 'show-status': state.filter.status = el.dataset.status; renderStatusChips(); renderStudentGrid(); switchTab('students'); break;
      case 'copy-code': copyText(el.dataset.code); break;
      case 'new-class': openNewClass(); break;
      case 'open-class': selectClass(el.dataset.code); switchTab('overview'); break;
      case 'delete-class': deleteClass(el.dataset.code); break;
      case 'sign-out': signOut(); break;
      case 'export-class': exportSummary(); break;
      case 'export-raw': exportRaw(); break;
      case 'export-student': exportStudent(id); break;
      case 'remove-student': removeStudent(id); break;
      case 'close-modal': closeModal(); break;
      case 'confirm-yes': { const r = confirmResolver; confirmResolver = null; closeModal(); if (r) r(true); break; }
      case 'confirm-no': closeModal(); break;
    }
  }

  function onSubmit(e) {
    const f = e.target;
    if (f.id === 'setup-form') { e.preventDefault(); submitSetup(f); }
    else if (f.id === 'auth-form') { e.preventDefault(); submitAuth(f); }
    else if (f.id === 'new-class-form') { e.preventDefault(); submitNewClass(f); }
  }

  async function submitSetup(f) {
    const btn = f.querySelector('button[type="submit"]');
    hideMsg('#setup-error');
    setBusy(btn, true, 'Checking...');
    try {
      await D.testConnection(f.url.value, f.key.value);
      D.saveDbSettings(f.url.value, f.key.value);
      localStorage.removeItem('reado-demo');
      location.reload();
    } catch (err) {
      showMsg('#setup-error', err.message);
      setBusy(btn, false);
    }
  }

  async function submitAuth(f) {
    const btn = $('#auth-submit');
    const email = f.email.value.trim();
    const password = f.password.value;
    const name = f.name.value.trim();
    hideMsg('#auth-error');
    hideMsg('#auth-ok');
    setBusy(btn, true, state.authTab === 'signup' ? 'Creating account...' : 'Signing in...');
    try {
      if (state.authTab === 'signup') {
        if (!name) throw new Error('Please type your name.');
        const res = await state.source.signUp(email, password, name);
        if (res.needsConfirm) {
          setBusy(btn, false);
          setAuthTab('signin');
          showMsg('#auth-ok', 'Account created. Open your email, click the confirmation link, then return here and sign in.');
          return;
        }
        await enterApp(res.user);
      } else {
        const user = await state.source.signIn(email, password);
        await enterApp(user);
      }
    } catch (err) {
      showMsg('#auth-error', err.message);
    } finally {
      setBusy(btn, false);
    }
  }

  function resetDb() {
    const s = D.getDbSettings();
    if (s && s.fromFile) { toast('The database is configured in js/config.js. Edit that file to change it.'); return; }
    D.clearDbSettings();
    localStorage.removeItem('reado-demo');
    location.reload();
  }

  async function signOut() {
    if (state.source && state.source.mode === 'demo') { localStorage.removeItem('reado-demo'); location.reload(); return; }
    try { await state.source.signOut(); } catch (e) { /* ignore */ }
    localStorage.removeItem('reado-class');
    location.reload();
  }

  function switchTab(tab) {
    state.tab = tab;
    $$('.tab').forEach(function (t) { t.classList.toggle('active', t.dataset.tab === tab); });
    $$('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------
  //  Shared pieces of HTML
  // ------------------------------------------------------------------
  function avatar(s, size) {
    return '<span class="avatar av-' + size + '" style="background:' + s.bg + ';color:' + s.fg + '" aria-hidden="true">' + esc(s.initials) + '</span>';
  }
  function statusDot(color) { return '<span class="dot" style="background:' + color + '"></span>'; }
  function statusChip(st) {
    const m = A.STATUS[st];
    return '<span class="chip chip-' + m.cls + '">' + statusDot(m.color) + ' ' + m.label + '</span>';
  }
  function profileChip(p) {
    const m = A.PROFILES[p];
    return m ? '<span class="pchip" style="--c:' + m.color + '">' + statusDot(m.color) + ' ' + esc(m.label) + '</span>' : '';
  }
  function helpBtn(topic) { return '<button class="help-dot" data-action="help" data-topic="' + topic + '" title="What does this mean?" aria-label="What does this mean?">?</button>'; }
  function codeChip(code) {
    return '<div class="code-chip"><div><div class="lbl">Class code</div><div class="code">' + esc(code) + '</div></div>' +
      '<button class="btn btn-sm" data-action="copy-code" data-code="' + esc(code) + '">' + ico('copy') + ' Copy</button></div>';
  }
  function emptyNoClass() {
    return '<div class="empty"><h3>No class yet</h3>' +
      '<p>Create a class to generate a code. Learners enter this code in the ReaDo game so their progress appears here.</p>' +
      '<button class="btn btn-primary" data-action="new-class">' + ico('plus') + ' Create a class</button></div>';
  }
  function joinSteps(code) {
    return '<ol class="steps">' +
      '<li><div>Write this code on the board:<br><span class="big-code">' + esc(code || '------') + '</span></div></li>' +
      '<li><div>Learners open <b>ReaDo</b>, enter their <b>first name</b> and the <b>class code</b>, then select <b>Save and Play</b>.</div></li>' +
      '<li><div>As they play, progress appears here automatically. This page checks for updates every minute (or click Refresh).</div></li>' +
      '</ol>' +
      '<div class="note"><b>Offline support:</b> If there is no internet in class, the game saves answers locally on the device and uploads them the next time it connects.</div>';
  }
  function behaviorBlock(counts) {
    const total = A.PROFILE_ORDER.reduce(function (t, p) { return t + (counts[p] || 0); }, 0);
    if (!total) return '<div class="empty-mini">No answers recorded yet.</div>';
    const segs = A.PROFILE_ORDER.map(function (p) {
      const n = counts[p] || 0;
      return n ? '<div class="seg-fill" style="width:' + (100 * n / total) + '%;background:' + A.PROFILES[p].color + '" title="' + esc(A.PROFILES[p].label) + ': ' + n + '"></div>' : '';
    }).join('');
    const legend = A.PROFILE_ORDER.map(function (p) {
      const n = counts[p] || 0;
      const m = A.PROFILES[p];
      return '<li>' + statusDot(m.color) + '<div><b>' + esc(m.label) + '</b> ' +
        '<span class="muted">' + n + ' (' + Math.round(100 * n / total) + '%)</span><div class="muted small">' + esc(m.tip) + '</div></div></li>';
    }).join('');
    return '<div class="stack-bar" role="img" aria-label="Reading behavior breakdown">' + segs + '</div><ul class="legend">' + legend + '</ul>';
  }
  function byAttention(a, b) {
    return (A.STATUS[a.status].rank - A.STATUS[b.status].rank) ||
      ((a.recentAccuracy == null ? 2 : a.recentAccuracy) - (b.recentAccuracy == null ? 2 : b.recentAccuracy)) ||
      a.name.localeCompare(b.name);
  }

  // ------------------------------------------------------------------
  //  Rendering
  // ------------------------------------------------------------------
  function renderAll() {
    renderOverview();
    renderStudentsTab();
    renderQuestions();
    renderClasses();
  }

  function renderClassSelect() {
    const sel = $('#class-select');
    if (!state.classes.length) {
      sel.innerHTML = '<option>No class yet - create one in Classes</option>';
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    sel.innerHTML = state.classes.map(function (c) {
      return '<option value="' + esc(c.code) + '"' + (c.code === state.code ? ' selected' : '') + '>' + esc(c.name) + ' (' + esc(c.code) + ')</option>';
    }).join('');
  }

  // ---------- Overview ----------
  function renderOverview() {
    const el = $('#tab-overview');
    const cls = currentClass();
    if (!cls) { el.innerHTML = emptyNoClass(); return; }
    const d = state.data;
    const sum = d.summary;
    let html = '<div class="hello"><div><h1>' + greet() + ', ' + esc(teacherName()) + '</h1>' +
      '<p class="muted">' + esc(cls.name) + ' &middot; Updated ' + (state.lastUpdated ? ago(state.lastUpdated) : '...') + '</p></div>' + codeChip(cls.code) + '</div>';

    if (!d.students.length) {
      el.innerHTML = html + '<section class="card"><div class="card-head"><h2>Waiting for learners</h2></div>' + joinSteps(cls.code) + '</section>';
      return;
    }

    function stat(iconName, val, lbl, tip, cls2) {
      return '<div class="stat ' + (cls2 || '') + '" title="' + esc(tip) + '"><div class="stat-ico">' + ico(iconName) + '</div><div><div class="stat-val">' + val + '</div><div class="stat-lbl">' + lbl + '</div></div></div>';
    }
    html += '<div class="stats">' +
      stat('users', sum.total, 'Learners', 'Learners who joined this class in the game.') +
      stat('calendar', sum.activeWeek, 'Played this week', 'Learners who answered at least one question in the last 7 days.') +
      stat('target', pct(sum.avgScore), 'Average score', 'Average percent of correct answers.') +
      stat('alert', sum.help, 'Need help', 'Learners who need your attention now.', sum.help ? 'bad' : 'good') +
      '</div>';

    const attention = d.students.filter(function (s) { return s.status === 'help' || s.status === 'watch'; }).sort(byAttention);
    const shown = attention.slice(0, 6);
    const attentionHtml = shown.length
      ? '<ul class="row-list">' + shown.map(function (s) {
          return '<li><button class="row-btn" data-action="open-student" data-id="' + esc(s.id) + '">' + avatar(s, 'sm') +
            '<div class="row-main"><div class="row-title">' + esc(s.name) + ' ' + statusChip(s.status) + '</div>' +
            '<div class="row-sub">' + esc(s.reasons[0]) + '</div></div><span class="chev">&rsaquo;</span></button></li>';
        }).join('') + '</ul>' +
        (attention.length > shown.length ? '<button class="btn btn-sm btn-block" style="margin-top:10px" data-action="show-status" data-status="help">See all ' + attention.length + ' learners</button>' : '')
      : '<div class="empty-mini">All learners are currently on track.</div>';

    const total = d.students.length;
    const modulesHtml = d.modules.map(function (m) {
      return '<div class="mod-row"><div class="mod-top"><span><b>Level ' + m.id + ':</b> ' + esc(m.name) + '</span>' +
        '<span class="muted">' + m.completed + ' of ' + total + ' finished</span></div>' +
        '<div class="bar"><div class="bar-fill good" style="width:' + (100 * m.completed / total) + '%"></div>' +
        '<div class="bar-fill info" style="width:' + (100 * m.inProgress / total) + '%"></div></div>' +
        '<div class="mod-sub muted">' + esc(m.topic) + (m.inProgress ? ' &middot; ' + m.inProgress + ' in progress' : '') + '</div></div>';
    }).join('') +
      '<div class="legend-inline"><span><span class="dot" style="background:var(--good)"></span> Finished</span><span><span class="dot" style="background:var(--info-bar)"></span> In progress</span></div>';

    html += '<div class="grid-2">' +
      '<section class="card"><div class="card-head"><h2>Who needs attention today</h2>' + helpBtn('status') + '</div>' + attentionHtml + '</section>' +
      '<section class="card"><div class="card-head"><h2>Level progress</h2></div>' + modulesHtml + '</section>' +
      '</div><div class="grid-2">' +
      '<section class="card"><div class="card-head"><h2>How the class is reading</h2>' + helpBtn('behavior') + '</div>' + behaviorBlock(d.profileTotals) + '</section>' +
      '<section class="card"><div class="card-head"><h2>Recent activity</h2></div>' + recentList(d.recent) + '</section>' +
      '</div>';
    el.innerHTML = html;
  }

  function eventText(it) {
    const where = A.moduleName(it.module);
    switch (it.event) {
      case 'joined': return 'joined the class';
      case 'level_complete': return 'finished ' + where;
      case 'level_failed': return 'lost all hearts in ' + where + ' and restarted';
      default: return it.ok ? 'answered correctly in ' + where
        : 'answered incorrectly in ' + where + (it.profile === 'Rushing' ? ' (too fast)' : '');
    }
  }
  function recentList(items) {
    if (!items.length) return '<div class="empty-mini">No activity recorded yet.</div>';
    return '<ul class="row-list">' + items.map(function (it) {
      const s = findStudent(it.sid);
      return '<li><button class="row-btn" data-action="open-student" data-id="' + esc(it.sid) + '">' + (s ? avatar(s, 'sm') : '') +
        '<div class="row-main"><div class="row-title" style="font-weight:600"><span><b>' + esc(s ? s.name : it.name) + '</b> ' + esc(eventText(it)) + '</span></div>' +
        '<div class="row-sub">' + ago(it.at) + '</div></div></button></li>';
    }).join('') + '</ul>';
  }

  // ---------- Learners ----------
  function renderStudentsTab() {
    const el = $('#tab-students');
    if (!currentClass()) { el.innerHTML = emptyNoClass(); delete el.dataset.built; return; }
    if (!el.dataset.built) {
      el.innerHTML =
        '<div class="page-head"><h1>Learners</h1><button class="btn btn-sm" data-action="export-class">' + ico('download') + ' Download list (CSV)</button></div>' +
        '<div class="toolbar">' +
          '<label class="search">' + ico('search') + '<input id="student-search" type="search" placeholder="Search a name..." autocomplete="off" aria-label="Search a learner"></label>' +
          '<select id="student-sort" aria-label="Sort learners">' +
            '<option value="attention">Sort: Needs help first</option>' +
            '<option value="name">Sort: Name (A to Z)</option>' +
            '<option value="progress">Sort: Most progress</option>' +
            '<option value="score">Sort: Highest score</option>' +
            '<option value="recent">Sort: Last played</option>' +
          '</select>' +
        '</div>' +
        '<div class="chips" id="status-chips"></div>' +
        '<div id="student-grid" class="student-grid"></div>';
      el.dataset.built = '1';
    }
    $('#student-search').value = state.filter.q;
    $('#student-sort').value = state.filter.sort;
    renderStatusChips();
    renderStudentGrid();
  }

  function renderStatusChips() {
    const box = $('#status-chips');
    if (!box) return;
    const sum = state.data.summary;
    const chips = [
      ['all', 'All', sum.total, null],
      ['help', 'Needs help', sum.help, 'var(--bad)'],
      ['watch', 'Keep an eye', sum.watch, 'var(--warn)'],
      ['good', 'On track', sum.good, 'var(--good)'],
      ['new', 'Not started', sum.notStarted, 'var(--muted)']
    ];
    box.innerHTML = chips.map(function (c) {
      const dot = c[3] ? statusDot(c[3]) + ' ' : '';
      return '<button class="filter-chip' + (state.filter.status === c[0] ? ' active' : '') + '" data-action="filter-status" data-status="' + c[0] + '">' + dot + c[1] + ' (' + c[2] + ')</button>';
    }).join('');
  }

  function renderStudentGrid() {
    const grid = $('#student-grid');
    if (!grid) return;
    const q = state.filter.q.trim().toLowerCase();
    let list = state.data.students.filter(function (s) {
      return (state.filter.status === 'all' || s.status === state.filter.status) && (!q || s.name.toLowerCase().indexOf(q) !== -1);
    });
    const sorters = {
      attention: byAttention,
      name: function (a, b) { return a.name.localeCompare(b.name); },
      progress: function (a, b) { return b.progress - a.progress; },
      score: function (a, b) { return (b.accuracy == null ? -1 : b.accuracy) - (a.accuracy == null ? -1 : a.accuracy); },
      recent: function (a, b) { return (b.lastActive || 0) - (a.lastActive || 0); }
    };
    list = list.slice().sort(sorters[state.filter.sort] || byAttention);

    if (!state.data.students.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>No learners yet</h3>' + joinSteps(state.code) + '</div>';
      return;
    }
    if (!list.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>No matching learners</h3><p>Try another name or select "All".</p></div>';
      return;
    }
    grid.innerHTML = list.map(function (s) {
      const barCls = s.progress >= 67 ? 'good' : s.progress >= 34 ? 'warn' : 'bad';
      return '<button class="student-card s-' + s.status + '" data-action="open-student" data-id="' + esc(s.id) + '">' +
        statusChip(s.status) + avatar(s, 'lg') +
        '<div class="sc-name">' + esc(s.name) + '</div>' +
        '<div class="sc-sub">Last played ' + ago(s.lastActive) + '</div>' +
        '<div class="progress" title="Game progress"><div class="progress-fill bar-fill ' + barCls + '" style="width:' + s.progress + '%"></div><span>' + s.progress + '% done</span></div>' +
        '<div class="sc-meta"><span>Score: ' + pct(s.accuracy) + '</span><span>Levels: ' + s.levelsDone + '/' + CFG.TOTAL_MODULES + '</span></div>' +
        '</button>';
    }).join('');
  }

  // ---------- Questions ----------
  function renderQuestions() {
    const el = $('#tab-questions');
    if (!currentClass()) { el.innerHTML = emptyNoClass(); return; }
    const qs = state.data.questions;
    let html = '<div class="page-head"><h1>Questions</h1>' + helpBtn('questions') + '</div>' +
      '<p class="muted">The <b>hardest questions are at the top</b>. Use this to decide what to re-teach in class.</p>';
    if (!qs.length) {
      el.innerHTML = html + '<div class="empty"><h3>No answers yet</h3><p>When learners answer questions in the game, you will see which ones are hardest.</p></div>';
      return;
    }
    html += '<div class="q-list">' + qs.map(function (q) {
      const c = scoreClass(q.firstTry);
      return '<div class="q-item"><div class="q-top"><span class="chip chip-info">Level ' + q.module + ' &middot; ' + esc(A.moduleName(q.module)) + ' &middot; Q' + (q.chunk + 1) + '</span>' +
        '<span class="q-score ' + c + '">' + pct(q.firstTry) + ' right on first try</span></div>' +
        '<div class="q-text">' + esc(q.text || 'Question ' + (q.chunk + 1)) + '</div>' +
        '<div class="bar"><div class="bar-fill ' + c + '" style="width:' + Math.round(100 * q.firstTry) + '%"></div></div>' +
        '<div class="q-meta muted">' + q.learners + ' learner' + (q.learners === 1 ? '' : 's') + ' &middot; ' + q.attempts + ' tries in total &middot; average ' + fmtTime(q.avgTime) + ' to answer</div></div>';
    }).join('') + '</div>';
    el.innerHTML = html;
  }

  // ---------- Classes ----------
  function renderClasses() {
    const el = $('#tab-classes');
    const demo = state.source && state.source.mode === 'demo';
    const list = state.classes.length ? state.classes.map(function (c) {
      const isCur = c.code === state.code;
      return '<div class="class-card' + (isCur ? ' current' : '') + '"><div>' +
        '<div class="cc-name">' + esc(c.name) + (isCur ? ' <span class="chip chip-info">Open now</span>' : '') + '</div>' +
        '<div class="cc-code">' + esc(c.code) + '</div>' +
        '<div class="muted small">Created ' + new Date(c.created_at).toLocaleDateString() + (isCur ? ' &middot; ' + state.data.students.length + ' learners' : '') + '</div></div>' +
        '<div class="cc-actions">' +
          (isCur ? '' : '<button class="btn btn-sm btn-primary" data-action="open-class" data-code="' + esc(c.code) + '">Open</button>') +
          '<button class="btn btn-sm" data-action="copy-code" data-code="' + esc(c.code) + '">' + ico('copy') + ' Copy code</button>' +
          '<button class="btn btn-sm btn-danger-ghost" data-action="delete-class" data-code="' + esc(c.code) + '">' + ico('trash') + ' Delete</button>' +
        '</div></div>';
    }).join('') : emptyNoClass();

    let account;
    if (demo) {
      account = '<p class="muted">You are using the <b>demo</b>. The learners here are sample records and nothing is saved.</p>' +
        '<button class="btn btn-primary btn-block" data-action="exit-demo">Exit demo and connect my class</button>';
    } else {
      const s = state.source ? state.source.settings : null;
      let host = '';
      try { host = s ? new URL(s.url).host : ''; } catch (e) { host = s ? s.url : ''; }
      account = '<div class="kv"><span><b>Name:</b> ' + esc(teacherName()) + '</span><span><b>Email:</b> ' + esc(state.user && state.user.email) + '</span>' +
        '<span class="muted small">Database: ' + esc(host) + '</span></div>' +
        '<div class="cc-actions"><button class="btn btn-sm" data-action="sign-out">' + ico('logout') + ' Sign out</button>' +
        (s && !s.fromFile ? '<button class="btn btn-sm" data-action="db-reset">Change database</button>' : '') + '</div>';
    }

    el.innerHTML = '<div class="page-head"><h1>My classes</h1><button class="btn btn-primary btn-sm" data-action="new-class">' + ico('plus') + ' New class</button></div>' +
      '<div class="class-list">' + list + '</div>' +
      '<div class="grid-2">' +
        '<section class="card"><h2>How learners join</h2>' + joinSteps(state.code) + '</section>' +
        '<section class="card"><h2>Account &amp; data</h2>' + account +
          (state.code ? '<div class="note"><button class="link" data-action="export-raw">Download every answer in this class (CSV)</button> for your records or Excel.</div>' : '') +
          '<div class="note"><b>Privacy:</b> The game only sends a first name or nickname, never a full name, photo, or location. You can remove a learner\'s data at any time from their profile.</div>' +
        '</section>' +
      '</div>';
  }

  // ------------------------------------------------------------------
  //  Learner profile pop-up
  // ------------------------------------------------------------------
  function openStudent(id) {
    const s = findStudent(id);
    if (!s) return;
    const st = A.STATUS[s.status];
    function mini(val, lbl) { return '<div class="mini"><div class="mini-val">' + val + '</div><div class="mini-lbl">' + lbl + '</div></div>'; }

    let levels = '';
    for (let m = 1; m <= CFG.TOTAL_MODULES; m++) {
      const mi = s.modules[m];
      let iconHtml = ico('clock'), text = 'Not started yet';
      if (mi && mi.completed) {
        iconHtml = ico('check'); text = 'Finished' + (mi.bestHearts != null ? ' with ' + mi.bestHearts + ' of 3 hearts left' : '');
      } else if (mi && mi.answers > 0) {
        iconHtml = ico('play'); text = 'In progress &middot; ' + Math.min(mi.passed.size, CFG.QUESTIONS_PER_MODULE) + ' of ' + CFG.QUESTIONS_PER_MODULE + ' questions passed';
      }
      if (mi && mi.failed) text += ' &middot; lost all hearts ' + mi.failed + (mi.failed === 1 ? ' time' : ' times');
      levels += '<li><span class="level-ico">' + iconHtml + '</span><div class="row-main"><b>Level ' + m + ': ' + esc(A.moduleName(m)) + '</b><div class="row-sub">' + text + '</div></div></li>';
    }

    const hist = s.history.slice(0, 25);
    const histHtml = hist.length ? '<ul class="hist-list">' + hist.map(function (h) {
      return '<li><span class="hist-ico" aria-hidden="true">' + (h.ok ? ico('check') : ico('x')) + '</span><div class="row-main"><div class="hist-q">' + esc(h.question || 'Question ' + (h.chunk + 1)) + '</div>' +
        '<div class="row-sub">Level ' + h.module + ' &middot; Q' + (h.chunk + 1) + ' &middot; ' + fmtTime(h.time) + (h.profile ? ' &middot; ' + profileChip(h.profile) : '') + ' &middot; ' + ago(h.at) + '</div></div></li>';
    }).join('') + '</ul>' + (s.history.length > hist.length ? '<p class="muted small center">Showing the latest ' + hist.length + ' of ' + s.history.length + ' answers. Download the CSV file to see all.</p>' : '')
      : '<div class="empty-mini">No answers recorded yet.</div>';

    openModal(
      '<div class="sd-head">' + avatar(s, 'xl') + '<div><h2>' + esc(s.name) + '</h2><div class="sd-tags">' + statusChip(s.status) +
        '<span class="muted">Last played ' + ago(s.lastActive) + '</span></div></div></div>' +
      '<div class="callout ' + st.cls + '"><h3>What this means</h3><ul>' + s.reasons.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
        '<h3>Suggested next step</h3><ul>' + s.actions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="mini-stats">' +
        mini(pct(s.accuracy), 'Overall score') + mini(s.progress + '%', 'Game progress') + mini(s.answers, 'Questions answered') +
        mini(s.answers ? fmtTime(s.avgTime) : '—', 'Average time to answer') + mini(s.levelsDone + '/' + CFG.TOTAL_MODULES, 'Levels finished') + mini(s.failed, 'Times lost all hearts') +
      '</div>' +
      '<h3 class="sec">Levels</h3><ul class="level-list">' + levels + '</ul>' +
      '<h3 class="sec"><span>Reading behavior</span>' + helpBtn('behavior') + '</h3>' + behaviorBlock(s.profiles) +
      '<h3 class="sec">Latest answers</h3>' + histHtml +
      '<div class="sd-actions"><button class="btn" data-action="export-student" data-id="' + esc(s.id) + '">' + ico('download') + ' Download learner\'s answers</button>' +
        '<button class="btn btn-danger-ghost" data-action="remove-student" data-id="' + esc(s.id) + '">' + ico('trash') + ' Remove learner</button></div>'
    );
  }

  // ------------------------------------------------------------------
  //  Pop-up helpers
  // ------------------------------------------------------------------
  function openModal(html) {
    $('#modal-body').innerHTML = html;
    $('#modal').hidden = false;
    document.body.classList.add('no-scroll');
    $('.modal-sheet').scrollTop = 0;
  }
  function closeModal() {
    if ($('#modal').hidden) return;
    $('#modal').hidden = true;
    document.body.classList.remove('no-scroll');
    if (confirmResolver) { const r = confirmResolver; confirmResolver = null; r(false); }
  }
  function confirmBox(title, messageHtml, yesLabel) {
    return new Promise(function (resolve) {
      if (confirmResolver) { const old = confirmResolver; confirmResolver = null; old(false); }
      openModal('<h2>' + esc(title) + '</h2><p class="confirm-text">' + messageHtml + '</p>' +
        '<div class="modal-actions"><button class="btn" data-action="confirm-no">Cancel</button>' +
        '<button class="btn btn-danger" data-action="confirm-yes">' + esc(yesLabel) + '</button></div>');
      confirmResolver = resolve;
    });
  }

  function openHelp(topic) {
    const behaviorList = A.PROFILE_ORDER.map(function (p) {
      const m = A.PROFILES[p];
      return '<li>' + statusDot(m.color) + ' <b>' + esc(m.label) + '</b> &mdash; ' + esc(m.tip) + '</li>';
    }).join('');
    const topics = {
      guide: ['How to use this dashboard',
        '<ol><li>Go to <b>Classes</b> and select <b>New class</b> to generate a 6-character <b>class code</b>.</li>' +
        '<li>Share the code with your learners. They enter their first name and class code in the ReaDo game.</li>' +
        '<li>As learners play, their answers appear here automatically.</li></ol>' +
        '<p><b>Sections</b></p><ul>' +
        '<li><b>Overview</b> &mdash; learners needing attention, level progress, and recent activity.</li>' +
        '<li><b>Learners</b> &mdash; individual progress cards. Select any learner for details and recommendations.</li>' +
        '<li><b>Questions</b> &mdash; hardest questions ranked first to guide classroom review.</li>' +
        '<li><b>Classes</b> &mdash; manage classes, copy codes, download CSV reports, and account settings.</li></ul>' +
        '<p class="muted">Tip: On a phone, open your browser menu and select <b>Add to Home screen</b> to use the dashboard like an app.</p>'],
      status: ['How learners are grouped',
        '<p>The dashboard evaluates each learner\'s <b>last 15 answers</b>:</p><ul>' +
        '<li><b>Needs help</b> &mdash; fewer than half correct, answering too fast in 40%+ of recent items, or inactive for 7+ days.</li>' +
        '<li><b>Keep an eye</b> &mdash; score below 70%, frequent hint usage, or occasional rushing.</li>' +
        '<li><b>On track</b> &mdash; reading carefully and answering accurately.</li>' +
        '<li><b>Not started</b> &mdash; joined the class but has not answered any questions yet.</li></ul>' +
        '<p class="muted">These indicators are decision aids. Your professional judgment as the teacher always comes first.</p>'],
      behavior: ['What "reading behavior" means',
        '<p>After every answer, the game\'s machine learning engine evaluates <b>response time</b>, <b>accuracy</b>, and <b>remaining hearts</b> to classify the attempt:</p>' +
        '<ul>' + behaviorList + '</ul>' +
        '<p><b>How it works:</b> The game uses <b>online K-Means clustering</b> to adaptively group reading speeds ("too fast", "careful", "slow") to each learner\'s pace.</p>' +
        '<p class="muted">In-game interventions respond immediately: rushing triggers a short "Time Bind" review pause, and struggling reveals a simplified hint.</p>'],
      questions: ['About the Questions tab',
        '<ul><li><b>Right on first try</b> &mdash; percentage of learners who answered the question correctly on their first attempt.</li>' +
        '<li>Questions below 50% (highlighted in red) are strong candidates for whole-class review.</li>' +
        '<li><b>Average time</b> &mdash; unusually long response times may indicate difficult vocabulary or text structure.</li></ul>']
    };
    const t = topics[topic] || topics.guide;
    openModal('<h2>' + t[0] + '</h2><div class="help-body">' + t[1] + '</div><div class="modal-actions"><button class="btn btn-primary" data-action="close-modal">Got it</button></div>');
  }

  // ------------------------------------------------------------------
  //  Classes: create / delete
  // ------------------------------------------------------------------
  function openNewClass() {
    openModal('<h2>Create a new class</h2><p class="muted">Each class gets its own code. Learners enter this code in the game to join.</p>' +
      '<form id="new-class-form" class="form"><label>Class name<input name="name" required maxlength="60" placeholder="e.g. Grade 4 - Rizal"></label>' +
      '<p class="form-msg form-error" id="new-class-error" hidden></p>' +
      '<div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Create class</button></div></form>');
    setTimeout(function () { const i = $('#new-class-form input'); if (i) i.focus(); }, 60);
  }

  async function submitNewClass(f) {
    const btn = f.querySelector('button[type="submit"]');
    const name = f.name.value.trim();
    if (!name) return;
    setBusy(btn, true, 'Creating...');
    try {
      const c = await state.source.createClass(name);
      state.lastUpdated = null;
      await loadClasses(c.code);
      switchTab('overview');
      openModal('<h2>Class created</h2><p>Share this code with your learners:</p><div class="center"><span class="big-code" style="font-size:2.2rem">' + esc(c.code) + '</span></div>' +
        joinSteps(c.code) + '<div class="modal-actions"><button class="btn" data-action="copy-code" data-code="' + esc(c.code) + '">' + ico('copy') + ' Copy code</button><button class="btn btn-primary" data-action="close-modal">Done</button></div>');
    } catch (err) {
      showMsg('#new-class-error', err.message);
      setBusy(btn, false);
    }
  }

  async function deleteClass(code) {
    const c = state.classes.find(function (x) { return x.code === code; });
    if (!c) return;
    const ok = await confirmBox('Delete this class?', 'This permanently deletes <b>' + esc(c.name) + '</b> (code ' + esc(c.code) + ') and <b>all learner progress</b> in it. This cannot be undone.', 'Delete class');
    if (!ok) return;
    try {
      await state.source.deleteClass(code);
      if (state.code === code) { state.code = null; localStorage.removeItem('reado-class'); }
      state.lastUpdated = null;
      toast('Class deleted.');
      await loadClasses();
    } catch (err) { toast(err.message, 'error'); }
  }

  async function removeStudent(id) {
    const s = findStudent(id);
    if (!s) return;
    const ok = await confirmBox('Remove ' + s.name + '?', 'This deletes all of <b>' + esc(s.name) + '</b>\'s answers in this class. If they play again with the same class code, they will appear again as a new learner.', 'Remove learner');
    if (!ok) return;
    try {
      await state.source.deleteStudent(state.code, s.id);
      toast(s.name + ' was removed.');
      state.loading = false;
      await loadData(true);
    } catch (err) { toast(err.message, 'error'); }
  }

  // ------------------------------------------------------------------
  //  Copy + download
  // ------------------------------------------------------------------
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied: ' + text);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('Copied: ' + text); }
      catch (e2) { toast('Could not copy. The code is ' + text); }
      ta.remove();
    }
  }

  function csvCell(v) {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function downloadCsv(filename, header, rows) {
    const text = [header].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    const blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Downloaded ' + filename);
  }
  function rawRows(rows) {
    return rows.map(function (r) {
      return [new Date(r.played_at).toLocaleString(), r.student_name, r.event, r.module_id || '', r.chunk_index != null ? Number(r.chunk_index) + 1 : '',
        r.question || '', r.is_correct == null ? '' : (r.is_correct ? 'Yes' : 'No'), r.time_seconds == null ? '' : r.time_seconds,
        r.profile ? (A.PROFILES[r.profile] ? A.PROFILES[r.profile].label : r.profile) : '', r.hearts_remaining == null ? '' : r.hearts_remaining];
    });
  }
  const RAW_HEADER = ['Date and time', 'Learner', 'Event', 'Level', 'Question #', 'Question', 'Correct', 'Seconds to answer', 'Reading behavior', 'Hearts left'];

  function exportSummary() {
    if (!state.data.students.length) { toast('There are no learners to download yet.'); return; }
    downloadCsv('reado-' + state.code + '-learners-' + today() + '.csv',
      ['Learner', 'Status', 'Game progress %', 'Score %', 'Questions answered', 'Average seconds to answer', 'Levels finished', 'Times lost all hearts', 'Last played', 'Notes'],
      state.data.students.slice().sort(byAttention).map(function (s) {
        return [s.name, A.STATUS[s.status].label, s.progress, s.accuracy == null ? '' : Math.round(100 * s.accuracy), s.answers,
          s.answers ? s.avgTime.toFixed(1) : '', s.levelsDone + '/' + CFG.TOTAL_MODULES, s.failed,
          s.lastActive ? s.lastActive.toLocaleString() : '', s.reasons.join(' ')];
      }));
  }
  function exportRaw() {
    if (!state.rows.length) { toast('There is no data to download yet.'); return; }
    downloadCsv('reado-' + state.code + '-all-answers-' + today() + '.csv', RAW_HEADER, rawRows(state.rows));
  }
  function exportStudent(id) {
    const s = findStudent(id);
    if (!s) return;
    const rows = state.rows.filter(function (r) { return String(r.student_id) === id; });
    downloadCsv('reado-' + state.code + '-' + s.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '-' + today() + '.csv', RAW_HEADER, rawRows(rows));
  }

  // ------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', init);
})();
