create table public.bell_portfolios (
  player_id text primary key references public.players(id) on delete cascade,
  tick_number integer not null,
  cash numeric(12, 2) not null,
  loan_owed numeric(12, 2) not null,
  total_dividends_earned numeric(12, 2) not null
);

create table public.bell_holdings (
  player_id text not null references public.bell_portfolios(player_id) on delete cascade,
  stock_id text not null references public.stocks(id) on delete cascade,
  shares numeric not null check (shares > 0),
  primary key (player_id, stock_id)
);

alter table public.bell_portfolios enable row level security;
alter table public.bell_holdings enable row level security;

grant all privileges on table public.bell_portfolios to service_role;
grant all privileges on table public.bell_holdings to service_role;

create or replace function public.refresh_bell_portfolio_snapshot(
  p_tick_number integer,
  p_force boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_tick integer;
begin
  select tick_number
  into current_tick
  from public.game_state
  where id = 'main'
  for update;

  if not found then
    raise exception 'Main game state row does not exist';
  end if;

  if not p_force and current_tick <> p_tick_number then
    return;
  end if;

  delete from public.bell_portfolios
  where player_id is not null;

  insert into public.bell_portfolios (
    player_id,
    tick_number,
    cash,
    loan_owed,
    total_dividends_earned
  )
  select
    id,
    p_tick_number,
    cash,
    loan_owed,
    total_dividends_earned
  from public.players;

  insert into public.bell_holdings (player_id, stock_id, shares)
  select player_id, stock_id, shares
  from public.holdings
  where shares > 0;
end;
$$;

revoke all on function public.refresh_bell_portfolio_snapshot(integer, boolean)
  from public, anon, authenticated;
grant execute on function public.refresh_bell_portfolio_snapshot(integer, boolean)
  to service_role;
