// =====================================================================
//  READO Teacher Dashboard - SETTINGS
// =====================================================================
//  OPTION A (easiest): leave SUPABASE_URL and SUPABASE_ANON_KEY empty.
//           The dashboard will ask for them on the first screen and
//           remember them in this browser.
//
//  OPTION B: paste them here so every computer that opens the
//           dashboard is connected automatically.
//           (Supabase -> Project Settings -> API)
//
//  The anon key is a PUBLIC key. It is safe to put here because the
//  database rules (supabase/schema.sql) only let a signed-in teacher
//  read the progress of their own classes.
// =====================================================================

window.READO_CONFIG = {
  SUPABASE_URL: "https://pegwwqavgawerzxhvrfl.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_f-29zxPFtWU3xC0yd1Hv8w_izk-lA5V",

  // Must match the game (questions.json): 3 levels with 3 questions each.
  TOTAL_MODULES: 3,
  QUESTIONS_PER_MODULE: 3,

  // Names shown to the teacher for each level (module_id in the game).
  MODULES: {
    1: { name: "Whispering Woods", topic: "Evaporation, melting and condensation" },
    2: { name: "Crystal Caves", topic: "Main idea and math word problems" },
    3: { name: "Volcano Heart", topic: "Physical and chemical changes" }
  },

  // How often (in seconds) the dashboard checks for new answers.
  AUTO_REFRESH_SECONDS: 60
};
