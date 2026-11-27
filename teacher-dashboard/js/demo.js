// =====================================================================
//  Demo data: realistic sample learners so the dashboard can be tried
//  without a database. It follows the same rules as the ReaDo game
//  (3 hearts, 3 questions per level, same reading-behavior labels).
// =====================================================================
window.ReadoDemo = (function () {
  'use strict';
  const CFG = window.READO_CONFIG;
  const DAY = 86400000;

  // Same questions as questions.json in the game
  const QUESTIONS = {
    1: [
      'Based on the story, why does the plant monster look weak and sleepy?',
      'How did the Mage defeat the solid Ice Slime?',
      'What does the Frost Wind spell do to the water vapor ghost?'
    ],
    2: [
      'What is the main idea of this story?',
      'Why did the Mage give the door 9 gems?',
      'How many throwing stars does the Mage have left after defeating the Bat?'
    ],
    3: [
      'According to the text, what happens to the water when it hits the hot fire?',
      'What happens to the dry wood when the Mage uses the Spark Spell?',
      'What causes the shiny iron armor to turn into orange rust?'
    ]
  };

  // Small seeded random number generator so the demo looks the same every time
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // [name, chance of a correct answer, play style, days since last played, play sessions]
  const CLASS_A = [
    ['Adrian', 0.92, 'careful', 0, 6], ['Jether', 0.86, 'careful', 0, 5], ['Liza Mae', 0.88, 'careful', 1, 5],
    ['Lebron', 0.78, 'careful', 1, 4], ['Kenjun', 0.70, 'mixed', 2, 4], ['John', 0.62, 'mixed', 1, 4],
    ['Paolo', 0.66, 'mixed', 4, 3], ['Xeb', 0.60, 'rusher', 1, 4], ['Axel', 0.55, 'rusher', 3, 3],
    ['Ana', 0.45, 'slow', 2, 3], ['Mark', 0.40, 'slow', 9, 2], ['Bea', 0, 'new', 1, 0]
  ];
  const CLASS_B = [['Carlo', 0.80, 'careful', 0, 4], ['Maria', 0.58, 'mixed', 2, 3], ['Josh', 0.50, 'rusher', 5, 2]];

  function simulateClass(code, people, seed, now) {
    const r = rng(seed);
    const rows = [];
    people.forEach(function (p, idx) {
      const name = p[0], skill = p[1], style = p[2], lastDays = p[3], sessions = p[4];
      const base = { class_code: code, student_id: code.toLowerCase() + '-' + idx, student_name: name, avatar: '' };
      const end = now - lastDays * DAY - r() * 3 * 3600000;
      const start = end - (sessions ? 9 : 0) * DAY;
      let t = start - 3600000;
      rows.push(Object.assign({}, base, { event: 'joined', played_at: new Date(t).toISOString() }));

      let mod = 1, chunk = 0, hearts = 3;
      for (let s = 0; s < sessions && mod <= CFG.TOTAL_MODULES; s++) {
        t = sessions > 1 ? start + (end - start) * (s / (sessions - 1)) : end;
        let steps = 4 + Math.floor(r() * 4);
        while (steps-- > 0 && mod <= CFG.TOTAL_MODULES) {
          const fast = style === 'rusher' ? r() < 0.5 : style === 'mixed' ? r() < 0.15 : r() < 0.04;
          const time = fast ? 0.8 + r() * 2 : style === 'slow' ? 9 + r() * 10 : 3.5 + r() * 5;
          const ok = r() < (fast ? 0.3 : skill);
          const profile = fast ? (ok ? 'Lucky_Guesser' : 'Rushing') : ok ? 'Mastering' : (hearts <= 1 ? 'Fatigued' : 'Struggling');
          t += (25 + r() * 40 + time) * 1000;
          rows.push(Object.assign({}, base, {
            event: 'answer', module_id: mod, chunk_index: chunk,
            question: (QUESTIONS[mod] && QUESTIONS[mod][chunk]) || ('Question ' + (chunk + 1)),
            is_correct: ok, time_seconds: Math.round(time * 100) / 100, profile: profile,
            hearts_remaining: hearts, played_at: new Date(t).toISOString()
          }));
          if (ok) {
            hearts = Math.min(3, hearts + 1);
            chunk++;
            if (chunk >= CFG.QUESTIONS_PER_MODULE) {
              t += 4000;
              rows.push(Object.assign({}, base, { event: 'level_complete', module_id: mod, hearts_remaining: hearts, played_at: new Date(t).toISOString() }));
              mod++; chunk = 0; hearts = 3;
            }
          } else {
            hearts--;
            if (hearts <= 0) {
              t += 3000;
              rows.push(Object.assign({}, base, { event: 'level_failed', module_id: mod, hearts_remaining: 0, played_at: new Date(t).toISOString() }));
              chunk = 0; hearts = 3;
            }
          }
        }
      }
    });
    rows.forEach(function (row, i) { row.id = i + 1; row.client_id = code + '-' + i; });
    return rows;
  }

  function build() {
    const now = Date.now();
    return {
      classes: [
        { code: 'RDO421', name: 'Grade 4 - Rizal (Demo)', created_at: new Date(now - 21 * DAY).toISOString() },
        { code: 'MAB582', name: 'Grade 4 - Mabini (Demo)', created_at: new Date(now - 14 * DAY).toISOString() }
      ],
      attempts: simulateClass('RDO421', CLASS_A, 421, now).concat(simulateClass('MAB582', CLASS_B, 582, now))
    };
  }

  return { build: build };
})();
