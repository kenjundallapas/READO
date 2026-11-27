-- =====================================================================
--  READO Teacher Dashboard - database setup
--  HOW TO USE: Supabase -> SQL Editor -> New query -> paste this whole
--  file -> click "Run". It is safe to run more than once.
-- =====================================================================

-- 1) CLASSES: one row per class. The teacher who creates it owns it.
create table if not exists public.classes (
  code        text primary key check (code ~ '^[A-Z0-9]{4,10}$'),
  name        text not null check (char_length(name) between 1 and 60),
  teacher_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- 2) ATTEMPTS: every event the game sends (joined, answer, level_complete, level_failed)
create table if not exists public.attempts (
  id                bigint generated always as identity primary key,
  client_id         text not null unique,          -- made by the game, stops duplicates when it re-sends
  class_code        text not null references public.classes(code) on delete cascade,
  student_id        text not null,                 -- random id made on the learner's device
  student_name      text not null check (char_length(student_name) between 1 and 40),
  avatar            text,
  event             text not null default 'answer'
                    check (event in ('joined', 'answer', 'level_complete', 'level_failed')),
  module_id         int,
  chunk_index       int,
  question          text,
  is_correct        boolean,
  time_seconds      real,
  profile           text,                          -- reading behavior from ml_engine.gd
  hearts_remaining  int,
  played_at         timestamptz not null default now(),  -- time on the device (works offline)
  received_at       timestamptz not null default now()   -- time it reached the server
);
create index if not exists attempts_class_time_idx on public.attempts (class_code, played_at);
create index if not exists attempts_student_idx on public.attempts (class_code, student_id);

-- 3) Helper functions the GAME can call without logging in
create or replace function public.is_valid_class(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.classes where code = upper(trim(p_code)));
$$;

create or replace function public.get_class_name(p_code text)
returns text language sql stable security definer set search_path = public as $$
  select name from public.classes where code = upper(trim(p_code));
$$;

grant usage on schema public to anon, authenticated;
grant execute on function public.is_valid_class(text) to anon, authenticated;
grant execute on function public.get_class_name(text) to anon, authenticated;
grant select, insert, update, delete on public.classes to authenticated;
grant insert on public.attempts to anon, authenticated;
grant select, delete on public.attempts to authenticated;

-- 4) SECURITY RULES (Row Level Security)
alter table public.classes  enable row level security;
alter table public.attempts enable row level security;

drop policy if exists "Teachers manage their own classes" on public.classes;
create policy "Teachers manage their own classes" on public.classes
  for all to authenticated
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

-- The game may ADD progress, but only for a class code that exists.
drop policy if exists "Game can send progress to a real class" on public.attempts;
create policy "Game can send progress to a real class" on public.attempts
  for insert to anon, authenticated
  with check (public.is_valid_class(class_code));

-- Only the teacher who owns the class can SEE its progress.
drop policy if exists "Teachers read their own class progress" on public.attempts;
create policy "Teachers read their own class progress" on public.attempts
  for select to authenticated
  using (exists (select 1 from public.classes c where c.code = attempts.class_code and c.teacher_id = auth.uid()));

-- Only the teacher who owns the class can REMOVE a learner's progress.
drop policy if exists "Teachers remove their own class progress" on public.attempts;
create policy "Teachers remove their own class progress" on public.attempts
  for delete to authenticated
  using (exists (select 1 from public.classes c where c.code = attempts.class_code and c.teacher_id = auth.uid()));

-- Done! You should see "Success. No rows returned".
