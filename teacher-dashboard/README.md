# 📖 ReaDo Teacher Dashboard

A mobile-friendly website where Grade 4 teachers can watch their learners' progress in the **ReaDo** game: who needs help, how far each learner is, which questions are hardest, and how carefully the class is reading.

- ✅ Works on phones, tablets and computers
- ✅ Light mode by default, dark mode optional (🌙)
- ✅ Demo mode with sample learners (no setup needed)
- ✅ Offline-first game: answers are saved on the phone and sent when there is internet
- ✅ Free to run (Supabase free plan + any free static host)

---

## 👀 Just want to look? (1 minute)

1. Double-click **`index.html`**.
2. Tap **▶ Try the demo**.

That's it. Nothing is saved in demo mode.

---

## 🛠️ Full setup (about 10–15 minutes, one time only)

### Step 1 — Create a free database
1. Go to <https://supabase.com> and sign up (free).
2. Click **New project**. Give it a name (e.g. `reado`), make a database password, choose the region **Southeast Asia (Singapore)**, then click **Create**.
3. Wait about 2 minutes until the project is ready.

### Step 2 — Create the tables
1. In Supabase, open **SQL Editor** (left menu) → **New query**.
2. Open the file **`supabase/schema.sql`** from this folder, copy **everything**, and paste it in.
3. Click **Run**. You should see *"Success. No rows returned"*.

### Step 3 — (Recommended) Turn off email confirmation
So teachers can sign in right after creating an account:
**Authentication → Sign In / Providers → Email** → turn **off** "Confirm email" → **Save**.
*(If you leave it on, teachers must click the link in their email before signing in.)*

### Step 4 — Copy your two keys
**Project Settings → API** (or **Data API / API Keys**). Copy:
- **Project URL** — looks like `https://abcd1234.supabase.co`
- **anon public key** (or **Publishable key**) — a long text

> 🔒 Never use the **service_role / secret** key. The anon/publishable key is meant to be public; the security rules in `schema.sql` protect the data.

### Step 5 — Connect the dashboard
1. Open **`index.html`**.
2. Paste the **Project URL** and **anon key** → **Connect database**.
3. Tap **Create account**, type your name, email and password.
4. Go to **🏫 Classes → ＋ New class**. You get a **class code** like `K7M2QX`.

*(Optional: paste the two keys into `js/config.js` instead, so every computer that opens the dashboard is already connected.)*

### Step 6 — Connect the Godot game
1. Open the ReaDo project in Godot.
2. Open **`readosync.gd`** and paste the same two values at the top:
   ```gdscript
   const SUPABASE_URL := "https://abcd1234.supabase.co"
   const SUPABASE_ANON_KEY := "your-anon-key"
   ```
3. Check **Project → Project Settings → Globals → Autoload** has **ReadoSync** (`res://readosync.gd`). It is already added in `project.godot`.
4. **Android export:** in **Project → Export → Android → Permissions**, tick **Internet**.

### Step 7 — Try it!
1. Run the game. On the main menu, a **"Join your class"** window appears.
2. Type a name and your class code → **Save and Play**.
3. Answer a question. Within about 30 seconds, tap **⟳** on the dashboard — the learner appears!

Learners can change their name or class code later with the **Settings** button on the main menu.

---

## 🌐 Put the dashboard online (so you can open it on your phone)

Any free static host works. Easiest options:

- **Netlify Drop:** go to <https://app.netlify.com/drop> and drag this whole folder onto the page. You get a link like `https://reado-dashboard.netlify.app`.
- **GitHub Pages:** put this folder in a GitHub repository → **Settings → Pages** → deploy from branch.

On a phone, open the link, then use the browser menu → **Add to Home screen** to open it like an app.

---

## 📊 What the teacher sees

| Tab | What it shows |
|---|---|
| 🏠 **Overview** | Greeting, class code, quick numbers, **who needs help today**, level progress, reading behavior of the class, recent activity |
| 👧 **Learners** | Every learner with status color, progress bar and score. Search, filter and sort. Tap a learner for details, suggested next steps, levels, and latest answers |
| 📝 **Questions** | Hardest questions first (percent right on first try) — great for deciding what to re-teach |
| 🏫 **Classes** | Create/delete classes, copy codes, download CSV files, account and privacy info |

**Status colors** (based on each learner's last 15 answers):
- 🔴 **Needs help** — fewer than half right, often answers too fast, or no play for 7 days
- 🟡 **Keep an eye** — score below 70%, often needs hints, or sometimes rushes
- 🟢 **On track** — reads carefully and answers correctly
- ⚪ **Not started** — joined but has not answered yet

**Reading behavior** comes from the game's ML engine (`ml_engine.gd`, online K-Means clustering of answer time + correctness + hearts): 📖 Reading carefully · 💡 Needed a hint · 😴 Tired · 🎲 Lucky guess · ⚡ Rushing.

---

## 🔒 Privacy & security
- The game only sends a **first name or nickname** and a random device ID — no full name, photo, or location.
- Only the **teacher who created a class** can see that class's data (Row Level Security in `schema.sql`).
- The game can only **add** progress to a class code that exists; it can never read anyone's data.
- Teachers can remove a learner's data anytime (learner profile → **Remove learner**) or delete a whole class.
- This supports the **Data Privacy Act of 2012 (RA 10173)** principle of collecting only what is needed.

---

## 📁 Files

```
reado-dashboard/
├── index.html            ← open this
├── css/styles.css        ← look and feel (light + dark)
├── js/config.js          ← optional: paste Supabase keys + level names
├── js/data.js            ← talks to the database (or demo data)
├── js/analytics.js       ← turns game events into progress, status and tips
├── js/demo.js            ← sample learners for demo mode
├── js/app.js             ← screens and buttons
└── supabase/schema.sql   ← run once in Supabase
```

Game side (in the ReaDo Godot project):
```
readosync.gd      ← NEW autoload: saves progress offline + uploads it
main_menu.gd      ← shows the "Join your class" window; Settings button changes it
main_screen.gd    ← sends each answer / level finished / level failed
project.godot     ← registers the ReadoSync autoload
```

---

## ❓ Troubleshooting

| Problem | Fix |
|---|---|
| "Your database is not set up yet" | Run `supabase/schema.sql` again (Step 2) |
| "The database key is not correct" | Copy the **anon public / publishable** key again (not the secret key) |
| "Please confirm your email first" | Click the link in your email, or turn off email confirmation (Step 3) |
| Learner doesn't appear | Check the game has the same URL/key, the class code is correct, and the phone has internet. Tap ⟳ on the dashboard. Answers wait on the phone until it is online |
| "We could not find that class code" in the game | The code is wrong or the class was deleted. Check the code in **Classes** |
| Dashboard is blank | It needs internet the first time to load the database library and fonts. The demo still works offline after loading |
