create table if not exists public.aircraft_cache (
  id integer primary key default 1 check (id = 1),
  payload jsonb not null,
  fetched_at timestamptz not null default now()
);

alter table public.aircraft_cache enable row level security;
revoke all on public.aircraft_cache from anon, authenticated;
grant all on public.aircraft_cache to service_role;