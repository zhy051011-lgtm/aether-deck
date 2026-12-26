-- =====================================================================
-- 星渊牌阵 · AETHER DECK — Supabase Optional Cloud Backend Schema
-- Run this SQL once in Supabase SQL Editor if you want live cloud sync
-- and real-time global/friends leaderboard across devices.
-- =====================================================================

-- 1. Unique Commander Profiles
create table if not exists public.profiles (
  uid text primary key,
  commander_code text unique not null,
  username text not null,
  avatar_ship text not null default 'aegis',
  motto text not null default '星辰大海，牌阵为锋',
  xp integer not null default 0,
  achievements jsonb not null default '[]'::jsonb,
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_uniq
  on public.profiles (lower(username));

-- 2. Cloud Auto-Save per Commander
create table if not exists public.cloud_saves (
  uid text primary key references public.profiles(uid) on delete cascade,
  save_data jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Global & Friends Leaderboard Entries
create table if not exists public.leaderboard_entries (
  id text primary key,
  uid text not null,
  commander_code text not null,
  username text not null,
  ship_id text not null default 'aegis',
  rank_title text not null default '见习领航员',
  cleared boolean not null default false,
  act_reached integer not null default 1 check (act_reached between 1 and 4),
  floor_reached integer not null default 1 check (floor_reached between 1 and 33),
  turns integer not null default 1 check (turns >= 1),
  max_combo integer not null default 0 check (max_combo >= 0),
  kills integer not null default 0 check (kills >= 0),
  deck_size integer not null default 12 check (deck_size >= 1),
  relic_count integer not null default 1 check (relic_count >= 0),
  score integer not null default 0 check (score >= 0 and score <= 30000),
  created_at timestamptz not null default now()
);

create index if not exists lb_score_idx on public.leaderboard_entries (score desc);
create index if not exists lb_speed_idx on public.leaderboard_entries (cleared, turns asc);
create index if not exists lb_combo_idx on public.leaderboard_entries (max_combo desc);

-- 4. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.cloud_saves enable row level security;
alter table public.leaderboard_entries enable row level security;

-- Public read policies for leaderboard & commander cards
create policy "Public read profiles" on public.profiles
  for select using (true);

create policy "Public upsert profiles" on public.profiles
  for insert with check (char_length(uid) = 32 and char_length(username) between 2 and 14);

create policy "Public update profiles" on public.profiles
  for update using (true) with check (char_length(username) between 2 and 14);

create policy "Public read cloud saves" on public.cloud_saves
  for select using (true);

create policy "Public upsert cloud saves" on public.cloud_saves
  for insert with check (char_length(uid) = 32);

create policy "Public update cloud saves" on public.cloud_saves
  for update using (true);

create policy "Public read leaderboard" on public.leaderboard_entries
  for select using (true);

create policy "Public insert leaderboard" on public.leaderboard_entries
  for insert with check (char_length(uid) = 32 and score between 0 and 30000);
