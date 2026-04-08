-- ============================================================================
-- DayOneAI — Supabase Schema
-- ============================================================================
-- Run this in the Supabase SQL Editor (Project → SQL Editor → New Query)
-- to create all tables, indexes, and Row Level Security policies that
-- DayOneAI needs.
--
-- This schema is safe to run on a fresh Supabase project. Do NOT run it on
-- a project that already has DayOneAI tables — it will not destroy data,
-- but it will fail with "already exists" errors.
-- ============================================================================


-- ─── 1. PROFILES ────────────────────────────────────────────────────────────
-- One row per user, created on signup. Stores onboarding answers and
-- the user's role/experience/industry profile.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text,
  role_specialization text,
  experience_level text check (experience_level in ('early', 'mid', 'senior', 'lead')),
  industry text,
  concerns text[] default '{}',
  goals text[] default '{}',
  ai_knowledge_level text,
  tools_used text[] default '{}',
  biggest_challenge text,
  learning_style text check (learning_style in ('visual', 'reading', 'hands_on', 'video')),
  onboarding_completed boolean default false,
  is_admin boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);


-- ─── 2. PROGRESS ────────────────────────────────────────────────────────────
-- One row per user, tracks AI Readiness Score, XP, streak, and current phase.

create table if not exists public.progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade unique,
  ai_readiness_score numeric default 10,
  total_xp numeric default 0,
  score_history jsonb default '[]'::jsonb,
  current_streak integer default 0,
  longest_streak integer default 0,
  last_activity_date date,
  total_sessions_completed integer default 0,
  current_phase text default 'foundations',
  current_day integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.progress enable row level security;

create policy "Users can view their own progress"
  on public.progress for select
  using (auth.uid() = user_id);

create policy "Users can update their own progress"
  on public.progress for update
  using (auth.uid() = user_id);

create policy "Users can insert their own progress"
  on public.progress for insert
  with check (auth.uid() = user_id);


-- ─── 3. SKILL FILES ─────────────────────────────────────────────────────────
-- One row per user. Contains the user's living markdown skill file
-- (curriculum, learning history, preferences). Updated after every session.

create table if not exists public.skill_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade unique,
  content text not null default '',
  version integer default 1,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.skill_files enable row level security;

create policy "Users can view their own skill file"
  on public.skill_files for select
  using (auth.uid() = user_id);

create policy "Users can insert their own skill file"
  on public.skill_files for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own skill file"
  on public.skill_files for update
  using (auth.uid() = user_id);


-- ─── 4. DAILY SESSIONS ──────────────────────────────────────────────────────
-- One row per user per day. Stores the generated lesson, quiz responses,
-- exercise response, and completion state.

create table if not exists public.daily_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_date date not null,
  phase text,
  lesson_content jsonb,
  quiz_responses jsonb,
  exercise_response text,
  completed boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id, session_date)
);

create index if not exists daily_sessions_user_date_idx
  on public.daily_sessions (user_id, session_date desc);

alter table public.daily_sessions enable row level security;

create policy "Users can view their own sessions"
  on public.daily_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert their own sessions"
  on public.daily_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own sessions"
  on public.daily_sessions for update
  using (auth.uid() = user_id);

create policy "Users can delete their own sessions"
  on public.daily_sessions for delete
  using (auth.uid() = user_id);


-- ─── 5. MENTOR CONVERSATIONS ────────────────────────────────────────────────
-- AI mentor chat history. Users can have multiple conversations.

create table if not exists public.mentor_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists mentor_conversations_user_idx
  on public.mentor_conversations (user_id, updated_at desc);

alter table public.mentor_conversations enable row level security;

create policy "Users can view their own conversations"
  on public.mentor_conversations for select
  using (auth.uid() = user_id);

create policy "Users can insert their own conversations"
  on public.mentor_conversations for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own conversations"
  on public.mentor_conversations for update
  using (auth.uid() = user_id);

create policy "Users can delete their own conversations"
  on public.mentor_conversations for delete
  using (auth.uid() = user_id);


-- ─── 6. ADMIN KNOWLEDGE BASE ────────────────────────────────────────────────
-- A single shared document of facts/context used to enrich AI prompts
-- (e.g., "current AI tools available", model release notes, etc.).
-- Self-hosters can leave this empty or populate it as they wish.

create table if not exists public.admin_knowledge_base (
  id uuid primary key default gen_random_uuid(),
  content text not null default '',
  updated_at timestamptz default now()
);

alter table public.admin_knowledge_base enable row level security;

-- Anyone authenticated can read the knowledge base (it's used by the AI)
create policy "Authenticated users can read knowledge base"
  on public.admin_knowledge_base for select
  using (auth.role() = 'authenticated');

-- Only admins can write — self-hosters can update via Supabase dashboard
create policy "Admins can update knowledge base"
  on public.admin_knowledge_base for all
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.is_admin = true
    )
  );


-- ─── 7. FEEDBACKS ───────────────────────────────────────────────────────────
-- User-submitted feedback (bug reports, suggestions).

create table if not exists public.feedbacks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  page text,
  message text not null,
  type text default 'general',
  created_at timestamptz default now()
);

create index if not exists feedbacks_created_idx
  on public.feedbacks (created_at desc);

alter table public.feedbacks enable row level security;

create policy "Users can insert feedback"
  on public.feedbacks for insert
  with check (auth.role() = 'authenticated');

create policy "Users can view their own feedback"
  on public.feedbacks for select
  using (auth.uid() = user_id);


-- ============================================================================
-- DONE
-- ============================================================================
-- After running this, you can sign up at /signup in your DayOneAI install
-- and the app will populate these tables as you use it.
--
-- To make yourself an admin (so you can edit the knowledge base):
--   update public.profiles set is_admin = true where id = '<your-user-id>';
-- ============================================================================
