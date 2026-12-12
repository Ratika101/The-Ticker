-- ============================================================
-- STOCK TICKER (1937 Live Exchange) - Supabase Database Setup
-- Paste this entire script into Supabase -> SQL Editor -> Run
-- ============================================================

-- 1. Main shared game state (single row: id = 'main')
create table if not exists public.game_state (
  id text primary key default 'main',
  tick_number integer not null default 0,
  next_session_index integer not null default 0,
  last_auto_tick_key text not null default '',
  stocks jsonb not null,
  settings jsonb not null,
  logs jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Players table (Display Name + hashed 4-digit PIN)
create table if not exists public.players (
  id text primary key,
  name text not null unique,
  pin_hash text not null,
  is_admin boolean not null default false,
  cash numeric(12, 2) not null default 5000.00,
  holdings jsonb not null default '{}'::jsonb,
  has_borrowed boolean not null default false,
  loan_owed numeric(12, 2) not null default 0.00,
  total_dividends numeric(12, 2) not null default 0.00,
  last_trade_at bigint,
  last_seen_at bigint,
  created_at timestamptz not null default now()
);

-- Lock down direct public access (all reads/writes go through our Next.js server API)
alter table public.game_state enable row level security;
alter table public.players enable row level security;

-- Grant full access to the server-side service_role key
grant all privileges on table public.game_state to service_role;
grant all privileges on table public.players to service_role;
