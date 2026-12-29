create table public.stocks (
  id text primary key,
  game_state_id text not null references public.game_state(id) on delete cascade,
  symbol text not null,
  name text not null,
  sector text not null,
  color text not null,
  price integer not null,
  previous_price integer not null,
  last_action text,
  last_amount integer not null,
  last_special text not null,
  history jsonb not null default '[]'::jsonb,
  splits integer not null default 0,
  crashes integer not null default 0
);

create table public.holdings (
  player_id text not null references public.players(id) on delete cascade,
  stock_id text not null references public.stocks(id) on delete cascade,
  shares numeric not null check (shares >= 0),
  primary key (player_id, stock_id)
);

alter table public.game_state
  drop column stocks;

alter table public.players
  drop column holdings;

alter table public.stocks enable row level security;
alter table public.holdings enable row level security;

grant all privileges on table public.stocks to service_role;
grant all privileges on table public.holdings to service_role;
