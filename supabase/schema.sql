-- =====================================================================
-- 星渊牌阵 · AETHER DECK — Hardened Production Supabase Schema (v2)
-- Designed to guarantee ZERO cross-account mixing, ZERO stale-tab
-- overwrites, hidden private write secrets, and server-side scoring!
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Unique Commander Profiles (private write secret never exposed publicly)
create table if not exists public.profiles (
  uid text primary key check (char_length(uid) = 32),
  secret_hash text not null,
  commander_code text unique not null,
  crest_seed text not null,
  username text not null check (char_length(username) between 2 and 14),
  avatar_ship text not null default 'aegis' check (avatar_ship in ('aegis', 'helios', 'bastion')),
  motto text not null default '星辰大海，牌阵为锋' check (char_length(motto) <= 32),
  xp integer not null default 0 check (xp >= 0),
  achievements jsonb not null default '[]'::jsonb,
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_uniq
  on public.profiles (lower(username));

-- 2. Cloud Auto-Save per Commander (with optimistic timestamp guard)
create table if not exists public.cloud_saves (
  uid text primary key references public.profiles(uid) on delete cascade,
  save_data jsonb,
  client_saved_at bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- 3. Leaderboard Entries (server-calculated score, hides private uid via view)
create table if not exists public.leaderboard_entries (
  id text primary key,
  uid text not null references public.profiles(uid) on delete cascade,
  commander_code text not null,
  crest_seed text not null,
  username text not null,
  ship_id text not null default 'aegis' check (ship_id in ('aegis', 'helios', 'bastion')),
  rank_title text not null default '见习领航员',
  cleared boolean not null default false,
  act_reached integer not null default 1 check (act_reached between 1 and 4),
  floor_reached integer not null default 1 check (floor_reached between 1 and 33),
  turns integer not null default 1 check (turns >= 1),
  max_combo integer not null default 0 check (max_combo >= 0),
  kills integer not null default 0 check (kills >= 0),
  deck_size integer not null default 12 check (deck_size >= 1),
  relic_count integer not null default 1 check (relic_count >= 0),
  score integer not null default 0 check (score >= 0 and score <= 40000),
  created_at timestamptz not null default now()
);

create index if not exists lb_score_idx on public.leaderboard_entries (score desc);
create index if not exists lb_speed_idx on public.leaderboard_entries (cleared, turns asc);
create index if not exists lb_combo_idx on public.leaderboard_entries (max_combo desc);

-- Safe public read-only view (NEVER exposes uid or secret_hash!)
create or replace view public.public_leaderboard as
select
  id, commander_code, crest_seed, username, ship_id, rank_title,
  cleared, act_reached, floor_reached, turns, max_combo, kills,
  deck_size, relic_count, score, created_at
from public.leaderboard_entries;

-- 4. Strict Row Level Security: DENY all direct anon writes/reads on raw tables
alter table public.profiles enable row level security;
alter table public.cloud_saves enable row level security;
alter table public.leaderboard_entries enable row level security;

revoke all on public.profiles from anon, authenticated;
revoke all on public.cloud_saves from anon, authenticated;
revoke all on public.leaderboard_entries from anon, authenticated;
grant select on public.public_leaderboard to anon, authenticated;

-- 5. SECURITY DEFINER RPCs (Owner-verified + Optimistic Lock + Server Scoring)
create or replace function public.rpc_upsert_profile(
  p_uid text,
  p_secret text,
  p_commander_code text,
  p_username text,
  p_avatar_ship text default 'aegis',
  p_motto text default '星辰大海，牌阵为锋',
  p_xp integer default 0,
  p_achievements jsonb default '[]'::jsonb,
  p_stats jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.profiles;
  v_hash text := encode(digest('AD_CLOUD_SEC|' || p_uid || '|' || p_secret, 'sha256'), 'hex');
  v_seed text := encode(digest('AD_PUBLIC_CREST|' || p_uid, 'sha256'), 'hex');
begin
  select * into v_existing from public.profiles where uid = p_uid;
  if found then
    if v_existing.secret_hash <> v_hash then
      return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED_OWNER');
    end if;
    update public.profiles
      set username = p_username,
          avatar_ship = p_avatar_ship,
          motto = p_motto,
          xp = greatest(v_existing.xp, p_xp),
          achievements = p_achievements,
          stats = p_stats,
          updated_at = now()
      where uid = p_uid;
  else
    insert into public.profiles (uid, secret_hash, commander_code, crest_seed, username, avatar_ship, motto, xp, achievements, stats)
    values (p_uid, v_hash, p_commander_code, v_seed, p_username, p_avatar_ship, p_motto, p_xp, p_achievements, p_stats);
  end if;
  return jsonb_build_object('ok', true, 'commander_code', p_commander_code);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'USERNAME_TAKEN');
end;
$$;

create or replace function public.rpc_save_run(
  p_uid text,
  p_secret text,
  p_save_data jsonb,
  p_client_saved_at bigint
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text := encode(digest('AD_CLOUD_SEC|' || p_uid || '|' || p_secret, 'sha256'), 'hex');
  v_owner_ok boolean;
  v_prev_ts bigint;
begin
  select exists(select 1 from public.profiles where uid = p_uid and secret_hash = v_hash) into v_owner_ok;
  if not v_owner_ok then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED_OWNER');
  end if;

  select client_saved_at into v_prev_ts from public.cloud_saves where uid = p_uid;
  if found and p_client_saved_at < v_prev_ts then
    -- Reject stale write from an older browser tab or device!
    return jsonb_build_object('ok', false, 'error', 'STALE_SAVE_IGNORED', 'server_saved_at', v_prev_ts);
  end if;

  insert into public.cloud_saves (uid, save_data, client_saved_at, updated_at)
  values (p_uid, p_save_data, p_client_saved_at, now())
  on conflict (uid) do update
    set save_data = excluded.save_data,
        client_saved_at = excluded.client_saved_at,
        updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_submit_leaderboard(
  p_id text,
  p_uid text,
  p_secret text,
  p_ship_id text,
  p_rank_title text,
  p_cleared boolean,
  p_act_reached integer,
  p_floor_reached integer,
  p_turns integer,
  p_max_combo integer,
  p_kills integer,
  p_deck_size integer,
  p_relic_count integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text := encode(digest('AD_CLOUD_SEC|' || p_uid || '|' || p_secret, 'sha256'), 'hex');
  v_prof public.profiles;
  v_score integer;
begin
  select * into v_prof from public.profiles where uid = p_uid and secret_hash = v_hash;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED_OWNER');
  end if;

  -- Server-enforced deterministic score calculation (anti-tamper!)
  v_score := greatest(100,
    (case when p_cleared then 10000 else 0 end)
    + greatest(1, least(4, p_act_reached)) * 1200
    + greatest(1, least(33, p_floor_reached)) * 120
    + greatest(0, least(80, p_kills)) * 25
    + greatest(0, least(40, p_max_combo)) * 60
    + greatest(0, least(25, p_relic_count)) * 80
    + (case when p_cleared then greatest(0, 2200 - greatest(1, p_turns) * 32) else 0 end)
  );

  insert into public.leaderboard_entries (
    id, uid, commander_code, crest_seed, username, ship_id, rank_title,
    cleared, act_reached, floor_reached, turns, max_combo, kills,
    deck_size, relic_count, score
  ) values (
    p_id, p_uid, v_prof.commander_code, v_prof.crest_seed, v_prof.username,
    p_ship_id, p_rank_title, p_cleared, p_act_reached, p_floor_reached,
    p_turns, p_max_combo, p_kills, p_deck_size, p_relic_count, v_score
  )
  on conflict (id) do nothing;

  return jsonb_build_object('ok', true, 'score', v_score);
end;
$$;

grant execute on function public.rpc_upsert_profile to anon, authenticated;
grant execute on function public.rpc_save_run to anon, authenticated;
grant execute on function public.rpc_submit_leaderboard to anon, authenticated;
