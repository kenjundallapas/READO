// =====================================================================
//  Analytics: turns the raw game events into easy-to-read information
//  for each learner, each question, and the whole class.
//
//  Event types sent by the game:
//    joined          - learner typed their name + class code
//    answer          - learner answered a question
//    level_complete  - learner finished a level
//    level_failed    - learner lost all 3 hearts and restarted the level
// =====================================================================
window.ReadoAnalytics = (function () {
  'use strict';
  const CFG = window.READO_CONFIG;
  const DAY = 86400000;
  const RECENT_N = 15; // status is based on the last 15 answers

  // Reading behaviors detected by the game's ML engine (ml_engine.gd)
  const PROFILES = {
    Mastering:     { label: 'Reading carefully',     color: 'var(--good)',   tip: 'Took time to read the story and answered correctly.' },
    Struggling:    { label: 'Needed a hint',         color: 'var(--warn)',   tip: 'Read the story but answered wrong, so the game showed a simpler hint.' },
    Fatigued:      { label: 'Tired or losing focus', color: 'var(--violet)', tip: 'Answered wrong while low on hearts. May be tired or frustrated.' },
    Lucky_Guesser: { label: 'Lucky guess',           color: 'var(--orange)', tip: 'Answered correctly, but too fast to have really read the story.' },
    Rushing:       { label: 'Rushing',               color: 'var(--bad)',    tip: 'Answered wrong very quickly. Probably tapped without reading.' }
  };
  const PROFILE_ORDER = ['Mastering', 'Struggling', 'Fatigued', 'Lucky_Guesser', 'Rushing'];

  const STATUS = {
    help:  { label: 'Needs help',  color: 'var(--bad)',   cls: 'bad',   rank: 0 },
    watch: { label: 'Keep an eye', color: 'var(--warn)',  cls: 'warn',  rank: 1 },
    new:   { label: 'Not started', color: 'var(--muted)', cls: 'muted', rank: 2 },
    good:  { label: 'On track',    color: 'var(--good)',  cls: 'good',  rank: 3 }
  };

  // Subtle professional palette for learner initial avatars (bg + text)
  const AVATAR_COLORS = [
    { bg: '#dbeafe', fg: '#1e40af' },
    { bg: '#dcfce7', fg: '#166534' },
    { bg: '#fef3c7', fg: '#92400e' },
    { bg: '#ede9fe', fg: '#5b21b6' },
    { bg: '#fce7f3', fg: '#9d174d' },
    { bg: '#e0f2fe', fg: '#075985' },
    { bg: '#ffedd5', fg: '#9a3412' },
    { bg: '#e2e8f0', fg: '#334155' }
  ];

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function initialsFor(name) {
    const parts = String(name || 'L').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'L';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function avatarFor(id, name) {
    const c = AVATAR_COLORS[hash(String(id)) % AVATAR_COLORS.length];
    return { initials: initialsFor(name), bg: c.bg, fg: c.fg };
  }
  function moduleName(id) {
    const m = CFG.MODULES[id];
    return m ? m.name : 'Level ' + id;
  }
  function isTrue(v) { return v === true || v === 'true' || v === 't'; }

  function newStudent(id) {
    const profiles = {};
    PROFILE_ORDER.forEach(function (p) { profiles[p] = 0; });
    return { id: id, name: 'Learner', firstSeen: null, lastActive: null, answers: 0, correct: 0, totalTime: 0, failed: 0, profiles: profiles, modules: {}, history: [] };
  }
  function moduleOf(s, m) {
    if (!s.modules[m]) s.modules[m] = { completed: false, failed: 0, answers: 0, correct: 0, passed: new Set(), bestHearts: null };
    return s.modules[m];
  }

  // Plain-language rules that decide the learner's status
  function classify(s) {
    const reasons = [], actions = [];
    if (!s.answers) {
      s.status = 'new';
      s.reasons = ['Joined the class but has not answered any questions yet.'];
      s.actions = ['Remind the learner to open ReaDo and start Level 1.'];
      return;
    }
    const pct = Math.round(100 * s.recentAccuracy);
    let help = false, watch = false;

    if (s.recentAccuracy < 0.5) {
      help = true;
      reasons.push('Gets fewer than half of the questions right lately (' + pct + '%).');
      actions.push('Sit with the learner for a short guided reading of the story, then answer the question together.');
    }
    if (s.guessRate >= 0.4) {
      help = true;
      reasons.push('Often answers too fast to have read the story (' + Math.round(100 * s.guessRate) + '% of recent answers).');
      actions.push('Remind the learner to read the whole story before answering. Watch them play one level.');
    }
    if (s.daysInactive >= 7 && s.progress < 100) {
      help = true;
      reasons.push('Has not played for ' + s.daysInactive + ' days.');
      actions.push('Check if the learner has a device at home. Give them time on a shared classroom device.');
    }
    if (!help) {
      if (s.recentAccuracy < 0.7) {
        watch = true;
        reasons.push('Score is a bit low lately (' + pct + '%).');
        actions.push('Give a little extra practice on the hardest questions (see the Questions tab).');
      }
      if (s.struggleRate >= 0.3) {
        watch = true;
        reasons.push('Often needs the hint to understand the story.');
        actions.push('Pre-teach difficult words before the learner plays the next level.');
      }
      if (s.guessRate >= 0.2) {
        watch = true;
        reasons.push('Sometimes answers too quickly.');
        actions.push('Encourage slow, careful reading.');
      }
    }
    s.status = help ? 'help' : watch ? 'watch' : 'good';
    if (s.status === 'good') {
      reasons.push('Reads carefully and answers correctly (' + pct + '% lately).');
      actions.push(s.progress >= 100
        ? 'Great job! Give the learner a harder reading challenge or let them help a classmate.'
        : 'Keep it up! Encourage the learner to finish the next level.');
    }
    s.reasons = reasons;
    s.actions = actions.filter(function (a, i) { return actions.indexOf(a) === i; });
  }

  function finishStudent(s, now) {
    const recent = s.history.slice(-RECENT_N);
    function share(keys) {
      if (!recent.length) return 0;
      return recent.filter(function (h) { return keys.indexOf(h.profile) !== -1; }).length / recent.length;
    }
    s.accuracy = s.answers ? s.correct / s.answers : null;
    s.recentAccuracy = recent.length ? recent.filter(function (h) { return h.ok; }).length / recent.length : null;
    s.guessRate = share(['Rushing', 'Lucky_Guesser']);
    s.struggleRate = share(['Struggling', 'Fatigued']);
    s.avgTime = s.answers ? s.totalTime / s.answers : 0;

    let passed = 0, done = 0;
    for (let m = 1; m <= CFG.TOTAL_MODULES; m++) {
      const mi = s.modules[m];
      if (!mi) continue;
      if (mi.completed) { done++; passed += CFG.QUESTIONS_PER_MODULE; }
      else passed += Math.min(mi.passed.size, CFG.QUESTIONS_PER_MODULE);
    }
    s.levelsDone = done;
    s.progress = Math.min(100, Math.round(100 * passed / (CFG.TOTAL_MODULES * CFG.QUESTIONS_PER_MODULE)));
    s.daysInactive = s.lastActive ? Math.floor((now - s.lastActive) / DAY) : null;
    s.history.reverse(); // newest first
    const av = avatarFor(s.id, s.name);
    s.initials = av.initials;
    s.bg = av.bg;
    s.fg = av.fg;
    classify(s);
    return s;
  }

  function analyze(rows, now) {
    now = now || new Date();
    const students = new Map();
    const questions = new Map();
    const profileTotals = {};
    PROFILE_ORDER.forEach(function (p) { profileTotals[p] = 0; });
    const sorted = (rows || []).slice().sort(function (a, b) { return new Date(a.played_at) - new Date(b.played_at); });
    let totalAnswers = 0;

    sorted.forEach(function (r) {
      const sid = String(r.student_id || 'unknown');
      let s = students.get(sid);
      if (!s) { s = newStudent(sid); students.set(sid, s); }
      const at = new Date(r.played_at);
      if (r.student_name) s.name = r.student_name;
      if (!s.firstSeen) s.firstSeen = at;
      s.lastActive = at;

      const mod = Number(r.module_id) || 0;
      const event = r.event || 'answer';
      const mi = mod > 0 ? moduleOf(s, mod) : null;

      if (event === 'level_complete' && mi) {
        mi.completed = true;
        mi.bestHearts = Math.max(mi.bestHearts || 0, Number(r.hearts_remaining) || 0);
      } else if (event === 'level_failed') {
        s.failed++;
        if (mi) mi.failed++;
      } else if (event === 'answer') {
        totalAnswers++;
        const ok = isTrue(r.is_correct);
        const chunk = Number(r.chunk_index) || 0;
        const time = Math.max(0, Number(r.time_seconds) || 0);
        const profile = PROFILES[r.profile] ? r.profile : null;
        s.answers++;
        s.totalTime += time;
        if (ok) s.correct++;
        if (profile) { s.profiles[profile]++; profileTotals[profile]++; }
        if (mi) { mi.answers++; if (ok) { mi.correct++; mi.passed.add(chunk); } }
        s.history.push({ at: at, module: mod, chunk: chunk, question: r.question || '', ok: ok, time: time, profile: profile });

        const key = mod + '|' + chunk;
        let q = questions.get(key);
        if (!q) { q = { key: key, module: mod, chunk: chunk, text: '', attempts: 0, correct: 0, totalTime: 0, first: new Map() }; questions.set(key, q); }
        if (r.question) q.text = r.question;
        q.attempts++;
        q.totalTime += time;
        if (ok) q.correct++;
        if (!q.first.has(sid)) q.first.set(sid, ok);
      }
    });

    const list = Array.from(students.values()).map(function (s) { return finishStudent(s, now); });

    const qlist = Array.from(questions.values()).map(function (q) {
      let firstOk = 0;
      q.first.forEach(function (v) { if (v) firstOk++; });
      return {
        key: q.key, module: q.module, chunk: q.chunk, text: q.text, attempts: q.attempts, learners: q.first.size,
        accuracy: q.attempts ? q.correct / q.attempts : 0,
        firstTry: q.first.size ? firstOk / q.first.size : 0,
        avgTime: q.attempts ? q.totalTime / q.attempts : 0
      };
    }).sort(function (a, b) { return (a.firstTry - b.firstTry) || (b.attempts - a.attempts); });

    const modules = [];
    for (let m = 1; m <= CFG.TOTAL_MODULES; m++) {
      let completed = 0, inProgress = 0;
      list.forEach(function (s) {
        const mi = s.modules[m];
        if (!mi) return;
        if (mi.completed) completed++;
        else if (mi.answers > 0) inProgress++;
      });
      modules.push({ id: m, name: moduleName(m), topic: (CFG.MODULES[m] || {}).topic || '', completed: completed, inProgress: inProgress });
    }

    const withAnswers = list.filter(function (s) { return s.answers > 0; });
    function count(st) { return list.filter(function (s) { return s.status === st; }).length; }
    const summary = {
      total: list.length,
      activeWeek: list.filter(function (s) { return s.answers > 0 && s.daysInactive !== null && s.daysInactive < 7; }).length,
      avgScore: withAnswers.length ? withAnswers.reduce(function (t, s) { return t + s.accuracy; }, 0) / withAnswers.length : null,
      help: count('help'), watch: count('watch'), good: count('good'), notStarted: count('new')
    };

    const recent = sorted.slice(-12).reverse().map(function (r) {
      return {
        at: new Date(r.played_at), sid: String(r.student_id || 'unknown'), name: r.student_name || 'Learner',
        event: r.event || 'answer', module: Number(r.module_id) || 0, ok: isTrue(r.is_correct), profile: r.profile
      };
    });

    return { students: list, questions: qlist, modules: modules, profileTotals: profileTotals, totalAnswers: totalAnswers, summary: summary, recent: recent };
  }

  return { analyze: analyze, PROFILES: PROFILES, PROFILE_ORDER: PROFILE_ORDER, STATUS: STATUS, moduleName: moduleName, avatarFor: avatarFor };
})();
