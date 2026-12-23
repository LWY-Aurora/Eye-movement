-- Run this script once in Supabase SQL Editor.
create table if not exists public.gaze_sessions (
  id uuid primary key default gen_random_uuid(),
  client_session_id text not null unique,
  created_at timestamptz not null default now(),
  subject_id text not null,
  session_date date not null,
  sex text not null,
  age smallint not null check (age between 0 and 130),
  task text not null check (task in ('anti', 'memory')),
  calibration jsonb,
  trials jsonb not null,
  formal_trial_count integer not null default 0,
  scorable_count integer not null default 0,
  correct_count integer not null default 0,
  accuracy numeric(5,2),
  app_version text not null default 'gaze-lab-h5'
);

alter table public.gaze_sessions enable row level security;

revoke all on table public.gaze_sessions from anon, authenticated;
grant insert on table public.gaze_sessions to anon;

drop policy if exists "anonymous can insert gaze sessions" on public.gaze_sessions;
create policy "anonymous can insert gaze sessions"
  on public.gaze_sessions
  for insert
  to anon
  with check (true);


