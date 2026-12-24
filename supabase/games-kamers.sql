-- Het Archief: TEGENSLAG rooms. One against one or two against two, every seat a person
-- or a bot, with rules the host picks. Run after games-tegenslag.sql; safe to run again.
--
-- The database stays the referee:
--   * The ball flies in straight legs. For every leg exactly one seat has to answer it.
--   * A person reports the height of their plate; the server decides hit or miss.
--   * Bots are played by the server at the moment a leg is made. Their answers are put in
--     the same list of legs, so one person's return can hold several bot returns.
--   * Nobody can read or write these tables directly. Everything goes through functions.
begin;

/* Tables -------------------------------------------------------------------- */
create table if not exists public.party_rooms (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'custom' check (kind in ('quick', 'custom')),
  code text,
  is_open boolean not null default false,
  status text not null default 'lobby' check (status in ('lobby', 'live', 'done')),
  host uuid not null references public.profiles(id) on delete cascade,
  size smallint not null default 1 check (size in (1, 2)),
  rules jsonb not null default '{}',
  -- Seats 1 and 2 are the left team, 3 and 4 the right team. One against one uses 1 and 3.
  users uuid[] not null default array[null, null, null, null]::uuid[],
  bots smallint[] not null default array[null, null, null, null]::smallint[],
  seen timestamptz[] not null default array[null, null, null, null]::timestamptz[],
  again boolean[] not null default array[false, false, false, false],
  charge smallint[] not null default array[0, 0, 0, 0]::smallint[],
  y double precision[] not null default array[null, null, null, null]::double precision[],
  t double precision[] not null default array[null, null, null, null]::double precision[],
  turns integer[] not null default array[0, 0],
  round integer not null default 0,
  s1 smallint not null default 0,
  s2 smallint not null default 0,
  leg integer not null default 0,
  legs jsonb not null default '[]',
  toward smallint not null default 1,
  paused boolean not null default false,
  rally integer not null default 0,
  best_rally integer not null default 0,
  winner smallint,
  reason text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz
);
create unique index if not exists party_rooms_code on public.party_rooms (code) where code is not null;
create index if not exists party_rooms_users on public.party_rooms using gin (users);
create index if not exists party_rooms_host on public.party_rooms (host);

create table if not exists public.party_results (
  id uuid primary key default gen_random_uuid(),
  ended_at timestamptz not null default now(),
  size smallint not null,
  users uuid[] not null,
  bots smallint[] not null,
  s1 smallint not null,
  s2 smallint not null,
  winner smallint not null,
  reason text not null,
  ranked boolean not null
);
create index if not exists party_results_users on public.party_results using gin (users);

-- Sabotage: the cards everybody still holds, what is going on right now, and the button mash.
alter table public.party_rooms add column if not exists cards jsonb not null default '[[],[],[],[]]';
alter table public.party_rooms add column if not exists hex jsonb not null default '[]';
alter table public.party_rooms add column if not exists mash jsonb;

-- GEM is bot number 5: Gemini thinks up the tactics between points (see functions/gem-game).
-- gem holds the last plan, what GEM said, and how the points of this game went.
alter table public.party_rooms add column if not exists gem jsonb not null default '{}';
create table if not exists public.party_gem_calls (
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists party_gem_calls_at on public.party_gem_calls (at);
create index if not exists party_gem_calls_user on public.party_gem_calls (user_id);
alter table public.party_gem_calls enable row level security;
revoke all on public.party_gem_calls from public, anon, authenticated;

alter table public.party_rooms enable row level security;
alter table public.party_results enable row level security;
revoke all on public.party_rooms, public.party_results from public, anon, authenticated;

/* Rules and small helpers ----------------------------------------------------- */
-- Whatever a browser sends, only known choices are kept.
create or replace function public.party__rules(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'points', case when p->>'points' in ('3', '5', '7', '11', '15') then (p->>'points')::int else 7 end,
    'pace', case when p->>'pace' in ('1', '2', '3', '4') then (p->>'pace')::int else 2 end,
    'growth', case when p->>'growth' in ('0', '1', '2') then (p->>'growth')::int else 1 end,
    'plate', case when p->>'plate' in ('1', '2', '3') then (p->>'plate')::int else 2 end,
    'charge', case when p->>'charge' in ('0', '2', '4', '6') then (p->>'charge')::int else 4 end,
    'split', case when p->>'split' = 'half' then 'half' else 'turn' end,
    'fog', coalesce(p->>'fog' = 'true', false),
    'cards', coalesce(p->>'cards' <> 'false', true),
    'shrink', coalesce(p->>'shrink' = 'true', false))
$$;

create or replace function public.party__code() returns text
language plpgsql volatile set search_path = '' as $$
declare letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; bytes bytea; fresh text := '';
begin
  -- gen_random_uuid is a cryptographic source, unlike random().
  bytes := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
  for i in 0..5 loop fresh := fresh || substr(letters, 1 + (get_byte(bytes, i * 2 + case when i > 2 then 6 else 0 end) % 31), 1); end loop;
  return fresh;
end $$;

create or replace function public.party__seat(r public.party_rooms, p_user uuid) returns integer
language sql immutable set search_path = '' as $$ select array_position(r.users, p_user) $$;

create or replace function public.party__humans(r public.party_rooms) returns integer
language sql immutable set search_path = '' as $$ select count(u)::integer from unnest(r.users) u $$;

-- Only a normal duel between two people counts for the ranking.
create or replace function public.party__ranked(r public.party_rooms) returns boolean
language sql immutable set search_path = '' as $$
  select r.size = 1 and r.users[1] is not null and r.users[3] is not null
    and public.party__rules(r.rules) - 'split' = public.party__rules('{}') - 'split'
$$;

create or replace function public.party__arrival(l jsonb) returns double precision
language sql immutable set search_path = '' as $$
  select (l->>'t0')::float8 + abs(case when (l->>'vx')::float8 < 0 then 65 else 935 end - (l->>'bx')::float8) / abs((l->>'vx')::float8) * 1000
$$;
create or replace function public.party__landing(l jsonb) returns double precision
language sql immutable set search_path = '' as $$
  select public.duel__reflect((l->>'by')::float8 + (l->>'vy')::float8 * (public.party__arrival(l) - (l->>'t0')::float8) / 1000)
$$;

-- How far the middle of a plate may go. With "each their own half" partners stay apart.
create or replace function public.party__range(r public.party_rooms, p_seat integer, p_half double precision, out low double precision, out high double precision)
language plpgsql immutable set search_path = '' as $$
begin
  low := p_half; high := 560 - p_half;
  if r.size = 2 and r.rules->>'split' = 'half' then
    if p_seat % 2 = 1 then high := 280; else low := 280; end if;
  end if;
end $$;

create or replace function public.party__state(r public.party_rooms) returns jsonb
language sql volatile set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'kind', r.kind, 'open', r.is_open, 'status', r.status, 'host', r.host, 'size', r.size,
    'rules', r.rules, 'ranked', public.party__ranked(r), 'users', to_jsonb(r.users), 'bots', to_jsonb(r.bots),
    'charge', to_jsonb(r.charge), 'again', to_jsonb(r.again), 'turns', to_jsonb(r.turns),
    'round', r.round, 's1', r.s1, 's2', r.s2, 'leg', r.leg, 'legs', r.legs, 'paused', r.paused,
    'cards', r.cards, 'hex', r.hex, 'mash', r.mash,
    -- Only what GEM says; the plan stays secret.
    'gem', case when 5 = any(r.bots) then jsonb_build_object('n', r.gem->'n', 'nl', r.gem->'nl', 'en', r.gem->'en', 'talk', r.gem->'talk') end,
    'rally', r.rally, 'best_rally', r.best_rally, 'winner', r.winner, 'reason', r.reason,
    'away', (select jsonb_agg(r.users[i] is not null and coalesce(r.seen[i], r.created_at) < now() - interval '8 seconds' order by i) from generate_series(1, 4) i),
    'now', public.duel__now())
$$;
-- The code is only given to someone who asks as a member, never broadcast.
create or replace function public.party__answer(r public.party_rooms) returns jsonb
language sql volatile set search_path = '' as $$ select public.party__state(r) || jsonb_build_object('code', r.code) $$;

/* The ball --------------------------------------------------------------------- */
create or replace function public.party__leg(inout r public.party_rooms, p_bx double precision, p_by double precision, p_dir integer,
  p_speed double precision, p_actual double precision, p_slope double precision, p_t0 double precision, p_hot boolean)
language plpgsql volatile set search_path = '' as $$
declare vx double precision; vy double precision; team integer; seat integer; half double precision; l jsonb;
begin
  vx := p_actual / sqrt(1 + p_slope * p_slope) * p_dir;
  vy := abs(vx) * p_slope;
  team := case when p_dir < 0 then 1 else 2 end;
  half := (array[40, 56, 76])[(r.rules->>'plate')::int];
  if (r.rules->>'shrink')::boolean then half := greatest(28, half - 2 * r.rally); end if;
  r.leg := r.leg + 1;
  l := jsonb_build_object('n', r.leg, 'bx', p_bx, 'by', p_by, 'vx', vx, 'vy', vy, 't0', p_t0, 'speed', p_speed, 'hot', p_hot, 'half', half, 'rally', r.rally, 'hit', null, 'y', null);
  seat := team * 2 - 1;
  if r.size = 2 then
    if r.rules->>'split' = 'half' then seat := seat + (public.party__landing(l) >= 280)::int;
    else seat := seat + r.turns[team] % 2; end if;
  end if;
  r.turns[team] := r.turns[team] + 1;
  r.legs := r.legs || jsonb_build_array(l || jsonb_build_object('turn', seat));
end $$;

create or replace function public.party__serve(inout r public.party_rooms, p_toward integer, p_delay double precision)
language plpgsql volatile set search_path = '' as $$
declare speed double precision := 520 * (array[0.8, 1, 1.3, 1.6])[(r.rules->>'pace')::int];
begin
  r.rally := 0;
  r.legs := '[]';
  r.toward := p_toward;
  -- Between points a plate may move freely.
  r.t := array[null, null, null, null]::float8[];
  r := public.party__leg(r, 500, 560 * (0.3 + random() * 0.4), case p_toward when 1 then -1 else 1 end, speed, speed, (random() * 2 - 1) * 0.6, public.duel__now() + p_delay, false);
  r := public.party__fly(r);
end $$;

/* Sabotage ---------------------------------------------------------------------- */
-- Three different cards for everybody who plays.
create or replace function public.party__deal(r public.party_rooms) returns jsonb
language sql volatile set search_path = '' as $$
  select jsonb_agg(case when public.party__rules(r.rules)->'cards' = 'true' and (r.size = 2 or i % 2 = 1) then
    (select jsonb_agg(c) from (select c from unnest(array['trip', 'flip', 'ink', 'pigeons', 'quake']) c where i > 0 order by random() limit 3) hand)
    else '[]'::jsonb end order by i) from generate_series(1, 4) i
$$;

-- Is this team being sabotaged at that moment?
create or replace function public.party__hexed(r public.party_rooms, p_team integer, p_at double precision) returns boolean
language sql immutable set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements(r.hex) h where (h->>'team')::int = p_team and (h->>'from')::float8 <= p_at and (h->>'until')::float8 > p_at)
$$;

create or replace function public.party__curse(inout r public.party_rooms, p_card text, p_team integer, p_seat integer, p_from double precision)
language plpgsql volatile set search_path = '' as $$
begin
  r.hex := (select coalesce(jsonb_agg(h), '[]') from jsonb_array_elements(r.hex) h where (h->>'until')::float8 > public.duel__now())
    || jsonb_build_array(jsonb_build_object('card', p_card, 'team', p_team, 'by', p_seat, 'from', p_from, 'until', p_from + 6000));
end $$;

-- Plays a card if this seat holds it and the other team is not already suffering.
create or replace function public.party__play(inout r public.party_rooms, p_seat integer, p_card text, p_from double precision, out done boolean)
language plpgsql volatile set search_path = '' as $$
declare foe integer := case when p_seat < 3 then 2 else 1 end; hand jsonb := r.cards->(p_seat - 1);
begin
  done := false;
  if p_card is null or not coalesce(hand ? p_card, false) or exists (select 1 from jsonb_array_elements(r.hex) h where (h->>'team')::int = foe and (h->>'until')::float8 > least(p_from, public.duel__now())) then return; end if;
  r.cards := jsonb_set(r.cards, array[(p_seat - 1)::text], hand - p_card);
  r := public.party__curse(r, p_card, foe, p_seat, p_from);
  done := true;
end $$;

-- The button mash: who hammers hardest in four seconds. The winners get a loaded counter,
-- the losers a trip. Whoever does not report in time counts as nothing.
create or replace function public.party__settle(inout r public.party_rooms, p_all boolean)
language plpgsql volatile set search_path = '' as $$
declare a double precision; b double precision; won integer;
begin
  if r.mash is null or r.mash ? 'won' then return; end if;
  if not p_all and exists (select 1 from generate_series(1, 4) i where r.users[i] is not null and r.mash->'c'->(i - 1) = 'null'::jsonb) then return; end if;
  select avg(n) filter (where i < 3), avg(n) filter (where i > 2) into a, b from (
    select i, case when r.users[i] is null then (r.mash->'b'->>(i - 1))::float8 else coalesce((r.mash->'c'->>(i - 1))::float8, 0) end n
    from generate_series(1, 4) i where r.size = 2 or i % 2 = 1) q;
  won := case when a > b then 1 when b > a then 2 else 0 end;
  r.mash := r.mash || jsonb_build_object('won', won);
  if won > 0 then
    for i in won * 2 - 1 .. won * 2 loop
      if r.size = 2 or i % 2 = 1 then r.charge[i] := (r.rules->>'charge')::int; end if;
    end loop;
    r := public.party__curse(r, 'trip', 3 - won, null, (r.mash->>'to')::float8 + 1500);
  end if;
end $$;

-- The seat whose turn it is sends the last leg back.
create or replace function public.party__return(inout r public.party_rooms, p_y double precision, p_counter boolean)
language plpgsql volatile set search_path = '' as $$
declare
  l jsonb := r.legs->-1; seat integer := (l->>'turn')::int; need integer := (r.rules->>'charge')::int;
  at double precision := public.party__arrival(l); ball double precision := public.party__landing(l);
  speed double precision; slope double precision; counter boolean;
begin
  counter := coalesce(p_counter, false) and need > 0 and r.charge[seat] >= need;
  slope := greatest(-1, least(1, (ball - p_y) / ((l->>'half')::float8 + 13))) * case when counter then -1.15 else 1 end;
  speed := least(1240, (l->>'speed')::float8 * (array[1, 1.045, 1.09])[(r.rules->>'growth')::int + 1]);
  r.rally := r.rally + 1;
  r.best_rally := greatest(r.best_rally, r.rally);
  r.charge[seat] := case when counter then 0 else least(need, r.charge[seat] + 1) end;
  r.y[seat] := p_y;
  r.t[seat] := at;
  r := public.party__leg(r, case when seat < 3 then 65 else 935 end, ball, case when seat < 3 then 1 else -1 end,
    speed, speed * case when counter then 1.4 else 1 end, slope, at, counter);
end $$;

-- Which team GEM plays for, if at all.
create or replace function public.party__gem_team(r public.party_rooms) returns integer
language sql immutable set search_path = '' as $$
  select case when 5 in (r.bots[1], r.bots[2]) then 1 when 5 in (r.bots[3], r.bots[4]) then 2 end
$$;

create or replace function public.party__zone(p_y double precision) returns text
language sql immutable set search_path = '' as $$ select case when p_y < 187 then 'boven' when p_y < 373 then 'midden' else 'onder' end $$;

-- The slope that brings a ball from this height to a part of the other side. With the
-- highest risk it goes by way of the wall.
create or replace function public.party__aim(p_y double precision, p_zone text, p_risk integer) returns double precision
language plpgsql volatile set search_path = '' as $$
declare goal double precision; slope double precision; other double precision;
begin
  goal := case p_zone when 'boven' then 80 when 'midden' then 280 when 'onder' then 480 else (array[80, 280, 480])[1 + floor(random() * 3)::int] end;
  slope := (goal - p_y) / 870;
  if p_risk = 3 then
    other := (26 - goal - p_y) / 870;
    if abs((1094 - goal - p_y) / 870) < abs(other) then other := (1094 - goal - p_y) / 870; end if;
    if abs(other) <= 0.95 then slope := other; end if;
  end if;
  return slope;
end $$;

-- Bots answer straight away, until a person has to or a bot misses. They move like a
-- person: a reaction time, a top speed, and an error in where they think the ball lands.
create or replace function public.party__fly(inout r public.party_rooms)
language plpgsql volatile set search_path = '' as $$
declare
  l jsonb; seat integer; level integer; half double precision; reach double precision; low double precision; high double precision;
  at double precision; ball double precision; y0 double precision; goal double precision; step double precision; y1 double precision; hit boolean; dizzy boolean; played record;
  plan jsonb := r.gem->'plan'; risk integer := coalesce((r.gem->'plan'->>'risk')::int, 2); counter boolean; chance double precision; card text;
begin
  for i in 1..40 loop
    l := r.legs->-1;
    seat := (l->>'turn')::int;
    level := r.bots[seat];
    exit when level is null or l->>'hit' is not null;
    half := (l->>'half')::float8; reach := half + 13;
    at := public.party__arrival(l); ball := public.party__landing(l);
    select g.low, g.high into low, high from public.party__range(r, seat, half) g;
    y0 := greatest(low, least(high, coalesce(r.y[seat], 280)));
    -- A sabotaged bot aims worse. Bots play their own cards as well, now and then.
    dizzy := public.party__hexed(r, case when seat < 3 then 1 else 2 end, at);
    goal := greatest(low, least(high, ball + (random() * 2 - 1) * reach * (array[1.5, 1.24, 1.09, 1.02])[level] * case when dizzy then 1.4 else 1 end));
    counter := random() < (array[0.15, 0.35, 0.6, 0.85, 0.5])[level];
    card := (select c from jsonb_array_elements_text(r.cards->(seat - 1)) c order by random() limit 1); chance := 0.12;
    if level = 5 then
      -- GEM hits where the plan says. More risk means sharper balls and more mistakes.
      counter := (r.rules->>'charge')::int > 0 and r.charge[seat] >= (r.rules->>'charge')::int
        and random() < case plan->>'counter' when 'true' then 0.9 when 'false' then 0.1 else 0.5 end;
      if random() < (array[0.05, 0.1, 0.16])[risk] * (case when dizzy then 2 else 1 end) then
        goal := ball + reach * 1.3 * case when random() < 0.5 then -1 else 1 end;
      else
        goal := ball - reach * greatest(-0.95, least(0.95, public.party__aim(ball, plan->>'zone', risk) / case when counter then -1.15 else 1 end + (random() * 2 - 1) * 0.09));
      end if;
      goal := greatest(low, least(high, goal));
      if plan is not null then card := case when r.cards->(seat - 1) ? (plan->>'card') then plan->>'card' end; chance := 0.6; end if;
    end if;
    if r.rally > 1 and card is not null and random() < chance then
      select * into played from public.party__play(r, seat, card, at);
      r := played.r;
    end if;
    step := (array[430, 560, 720, 880, 800])[level] * greatest(0, at - (l->>'t0')::float8 - (array[320, 220, 130, 60, 90])[level]) / 1000;
    y1 := y0 + greatest(-step, least(step, goal - y0));
    hit := abs(ball - y1) <= reach and i < 40 and at > public.duel__now() - 50;
    r.legs := jsonb_set(r.legs, array[(jsonb_array_length(r.legs) - 1)::text], l || jsonb_build_object('y', y1, 'hit', hit));
    if not hit then r.y[seat] := y1; exit; end if;
    r := public.party__return(r, y1, counter);
  end loop;
end $$;

/* Start, points and the end ------------------------------------------------------ */
create or replace function public.party__begin(inout r public.party_rooms)
language plpgsql volatile set search_path = '' as $$
begin
  -- An empty seat never holds up a game.
  for i in 1..4 loop
    if r.size = 1 and i % 2 = 0 then r.users[i] := null; r.bots[i] := null;
    elsif r.users[i] is null and r.bots[i] is null then r.bots[i] := 2; end if;
  end loop;
  r.status := 'live'; r.round := r.round + 1; r.started_at := now(); r.ended_at := null;
  r.s1 := 0; r.s2 := 0; r.best_rally := 0; r.winner := null; r.reason := null; r.paused := false;
  r.charge := array[0, 0, 0, 0]; r.turns := array[0, 0]; r.again := array[false, false, false, false];
  r.y := array[null, null, null, null]::float8[];
  r.cards := public.party__deal(r); r.hex := '[]'; r.mash := null;
  r.gem := jsonb_strip_nulls(jsonb_build_object('at', r.gem->'at'));
  r := public.party__serve(r, 1 + floor(random() * 2)::int, case when public.party__humans(r) > 1 then 7000 else 5200 end);
end $$;

create or replace function public.party__finish(inout r public.party_rooms, p_winner integer, p_reason text)
language plpgsql volatile set search_path = '' as $$
declare ranked boolean := public.party__ranked(r);
begin
  if r.status <> 'live' then return; end if;
  r.status := 'done'; r.winner := p_winner; r.reason := p_reason; r.ended_at := now(); r.paused := false;
  -- Someone who leaves before the first point does not change anyone's record.
  if p_reason = 'score' or r.s1 + r.s2 > 0 then
    insert into public.party_results (size, users, bots, s1, s2, winner, reason, ranked)
      values (r.size, r.users, r.bots, r.s1, r.s2, p_winner, p_reason, ranked);
    if ranked then
      perform public.duel__count(r.users[1], p_winner = 1, r.best_rally);
      perform public.duel__count(r.users[3], p_winner = 2, r.best_rally);
    end if;
  end if;
end $$;

create or replace function public.party__point(inout r public.party_rooms, p_scorer integer)
language plpgsql volatile set search_path = '' as $$
declare played integer; start double precision := public.duel__now() + 2300; l jsonb := r.legs->-1;
begin
  -- What GEM learns from: who missed, and where the ball went.
  if public.party__gem_team(r) is not null and l is not null then
    r.gem := jsonb_set(r.gem, '{log}', coalesce(r.gem->'log', '[]') || jsonb_build_array(jsonb_build_object(
      'won', p_scorer = public.party__gem_team(r), 'zone', public.party__zone(public.party__landing(l)), 'rally', r.rally, 'hot', l->'hot')));
  end if;
  if p_scorer = 1 then r.s1 := r.s1 + 1; else r.s2 := r.s2 + 1; end if;
  played := r.s1 + r.s2;
  if greatest(r.s1, r.s2) >= (r.rules->>'points')::int then r := public.party__finish(r, p_scorer, 'score');
  elsif public.party__rules(r.rules)->'cards' = 'true' and played > 1 and played - coalesce((r.mash->>'n')::int, -9) > 3 and random() < 0.35 then
    -- What a bot (or whoever turns into one) will manage is decided beforehand.
    r.mash := jsonb_build_object('n', played, 'from', start, 'to', start + 4000, 'c', '[null, null, null, null]'::jsonb,
      'b', (select jsonb_agg((array[17, 23, 29, 35, 31])[coalesce(r.bots[i], 2)] + floor(random() * 7)::int order by i) from generate_series(1, 4) i));
    r := public.party__serve(r, 3 - p_scorer, 8300);
  else r := public.party__serve(r, 3 - p_scorer, 1900); end if;
end $$;

/* Coming and going ------------------------------------------------------------------ */
create or replace function public.party__save(r public.party_rooms) returns void
language plpgsql volatile set search_path = '' as $$
begin
  if public.party__humans(r) = 0 then delete from public.party_rooms where id = r.id; return; end if;
  update public.party_rooms d set
    code = r.code, is_open = r.is_open, status = r.status, host = r.host, size = r.size, rules = r.rules,
    users = r.users, bots = r.bots, seen = r.seen, again = r.again, charge = r.charge, y = r.y, t = r.t, turns = r.turns,
    round = r.round, s1 = r.s1, s2 = r.s2, leg = r.leg, legs = r.legs, toward = r.toward, paused = r.paused,
    cards = r.cards, hex = r.hex, mash = r.mash, gem = r.gem,
    rally = r.rally, best_rally = r.best_rally, winner = r.winner, reason = r.reason, started_at = r.started_at, ended_at = r.ended_at
  where d.id = r.id;
end $$;

create or replace function public.party__tell(r public.party_rooms) returns jsonb
language plpgsql volatile set search_path = '' as $$
begin
  begin
    perform realtime.send(public.party__state(r), 'state', 'party:' || r.id::text, true);
  exception when others then
    raise warning 'party broadcast: %', sqlerrm;
  end;
  return public.party__answer(r);
end $$;

-- Someone is gone. Between two people that ends the game; otherwise a bot takes the seat.
create or replace function public.party__drop(inout r public.party_rooms, p_seat integer)
language plpgsql volatile set search_path = '' as $$
declare gone uuid := r.users[p_seat];
begin
  if gone is null then return; end if;
  if r.status = 'live' and r.size = 1 and public.party__humans(r) = 2 then
    r := public.party__finish(r, case when p_seat < 3 then 2 else 1 end, 'left');
  end if;
  r.users[p_seat] := null; r.seen[p_seat] := null; r.again[p_seat] := false;
  if r.host = gone then r.host := coalesce(r.users[1], r.users[3], r.users[2], r.users[4], gone); end if;
  if r.status = 'live' then
    r.bots[p_seat] := 2;
    if public.party__humans(r) > 0 and not r.paused then r := public.party__fly(r); end if;
  end if;
end $$;

create or replace function public.party__leave_others(p_user uuid, p_keep uuid default null) returns void
language plpgsql volatile set search_path = '' as $$
declare r public.party_rooms;
begin
  delete from public.duel_queue where user_id = p_user;
  for r in select * from public.party_rooms d where d.users @> array[p_user] and d.id is distinct from p_keep order by d.id for update loop
    r := public.party__drop(r, public.party__seat(r, p_user));
    perform public.party__save(r);
    perform public.party__tell(r);
  end loop;
end $$;

create or replace function public.party__sweep() returns void
language plpgsql volatile set search_path = '' as $$
begin
  delete from public.duel_queue where seen_at < now() - interval '15 seconds';
  delete from public.party_rooms d where coalesce((select max(s) from unnest(d.seen) s), d.created_at) < now() - interval '3 minutes';
  delete from public.party_results where ended_at < now() - interval '180 days';
  delete from public.game_runs where started_at < now() - interval '2 days';
end $$;

-- Locks the caller's room and notes that they are there; everything below starts with this.
create or replace function public.party__mine(p_room uuid) returns public.party_rooms
language plpgsql volatile set search_path = '' as $$
declare me uuid := public.duel__me(); r public.party_rooms; seat integer;
begin
  select * into r from public.party_rooms where id = p_room for update;
  seat := public.party__seat(r, me);
  if seat is null then raise exception 'not_your_room' using errcode = '42501'; end if;
  r.seen[seat] := now();
  if public.duel__now() > (r.mash->>'to')::float8 + 1500 then r := public.party__settle(r, true); end if;
  return r;
end $$;

/* What a browser may call --------------------------------------------------------------- */
create or replace function public.party_open(p_size integer, p_rules jsonb, p_open boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.party_rooms;
begin
  perform public.party__sweep();
  perform public.party__leave_others(me);
  for attempt in 1..8 loop
    begin
      insert into public.party_rooms (code, host, size, rules, is_open, users, seen)
        values (public.party__code(), me, case when p_size = 2 then 2 else 1 end, public.party__rules(p_rules), coalesce(p_open, false),
          array[me, null, null, null]::uuid[], array[now(), null, null, null]::timestamptz[]) returning * into r;
      return public.party__answer(r);
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

create or replace function public.party_join(p_code text default null, p_room uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); tries integer; r public.party_rooms; seat integer;
begin
  if p_room is null then
    -- Guessing codes is pointless: ten attempts a minute out of 887 million.
    insert into public.duel_code_attempts as a (user_id, attempts) values (me, 1)
    on conflict (user_id) do update set
      attempts = case when a.window_started_at < now() - interval '1 minute' then 1 else a.attempts + 1 end,
      window_started_at = case when a.window_started_at < now() - interval '1 minute' then now() else a.window_started_at end
    returning attempts into tries;
    if tries > 10 then return jsonb_build_object('error', 'too_many'); end if;
    select * into r from public.party_rooms d where d.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  else
    select * into r from public.party_rooms d where d.id = p_room and (d.is_open or d.users @> array[me]) for update;
  end if;
  if r.id is null or coalesce((select max(s) from unnest(r.seen) s), r.created_at) < now() - interval '3 minutes' then return jsonb_build_object('error', 'not_found'); end if;
  if public.party__seat(r, me) is not null then return public.party__answer(r); end if;
  if r.status <> 'lobby' then return jsonb_build_object('error', 'busy'); end if;
  -- A free seat first. Somebody with the code may also take the seat of a bot.
  select i into seat from unnest(case when r.size = 2 then array[3, 2, 4, 1] else array[3, 1] end) with ordinality q(i, o)
    where r.users[i] is null and (r.bots[i] is null or p_room is null) order by r.bots[i] is not null, o limit 1;
  if seat is null then return jsonb_build_object('error', 'full'); end if;
  perform public.party__leave_others(me, r.id);
  r.users[seat] := me; r.seen[seat] := now(); r.bots[seat] := null;
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

-- Move to a seat that no person uses.
create or replace function public.party_sit(p_room uuid, p_seat integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.status = 'lobby' and p_seat between 1 and 4 and (r.size = 2 or p_seat % 2 = 1) and r.users[p_seat] is null then
    r.users[p_seat] := r.users[seat]; r.seen[p_seat] := now(); r.bots[p_seat] := null;
    r.users[seat] := null; r.seen[seat] := null;
  end if;
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

-- The host decides who may use a seat: 0 is free, 1 to 4 a bot, 5 is GEM. A person in it has to go.
create or replace function public.party_seat(p_room uuid, p_seat integer, p_bot integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.host <> r.users[seat] then raise exception 'not_the_host' using errcode = '42501'; end if;
  if r.status = 'lobby' and p_seat between 1 and 4 and (r.size = 2 or p_seat % 2 = 1) and p_seat <> seat then
    if r.users[p_seat] is not null then r.users[p_seat] := null; r.seen[p_seat] := null; r.code := public.party__code(); end if;
    r.bots[p_seat] := nullif(greatest(0, least(5, coalesce(p_bot, 0))), 0);
    -- GEM is one mind, so it never plays against itself.
    if r.bots[p_seat] = 5 then
      for i in 1..4 loop if r.bots[i] = 5 and (i < 3) <> (p_seat < 3) then r.bots[i] := 4; end if; end loop;
    end if;
  end if;
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

create or replace function public.party_setup(p_room uuid, p_size integer, p_rules jsonb, p_open boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer; target integer;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.host <> r.users[seat] then raise exception 'not_the_host' using errcode = '42501'; end if;
  if r.status <> 'lobby' or r.kind <> 'custom' then return public.party__answer(r); end if;
  if p_size = 1 and r.size = 2 then
    if public.party__humans(r) > 2 then return public.party__answer(r) || jsonb_build_object('error', 'too_many_players'); end if;
    foreach seat in array array[2, 4] loop
      if r.users[seat] is not null then
        target := case when r.users[seat - 1] is null then seat - 1 else 4 - (seat - 1) end;
        r.users[target] := r.users[seat]; r.seen[target] := r.seen[seat]; r.bots[target] := null;
        r.users[seat] := null; r.seen[seat] := null;
      end if;
      r.bots[seat] := null;
    end loop;
  end if;
  -- Going to two against two, GEM brings its own partner.
  if p_size = 2 and r.size = 1 then
    foreach target in array array[1, 3] loop
      if r.bots[target] = 5 and r.users[target + 1] is null and r.bots[target + 1] is null then r.bots[target + 1] := 5; end if;
    end loop;
  end if;
  r.size := case when p_size = 2 then 2 else 1 end;
  r.rules := public.party__rules(p_rules);
  r.is_open := coalesce(p_open, false);
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

create or replace function public.party_start(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.host <> r.users[seat] then raise exception 'not_the_host' using errcode = '42501'; end if;
  if r.status = 'lobby' then
    for i in 1..4 loop if r.seen[i] < now() - interval '15 seconds' then r := public.party__drop(r, i); end if; end loop;
    r := public.party__begin(r);
  end if;
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

create or replace function public.party_hit(p_room uuid, p_leg integer, p_y double precision, p_counter boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.party_rooms; seat integer; l jsonb; at double precision; ball double precision; half double precision;
  low double precision; high double precision; clock double precision := public.duel__now();
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  l := r.legs->-1;
  -- An old, repeated or foreign message: just answer with the current state.
  if r.status <> 'live' or r.paused or l is null or p_leg is distinct from r.leg or (l->>'turn')::int <> seat then return public.party__answer(r); end if;
  at := public.party__arrival(l);
  if clock < at - 250 then return public.party__answer(r) || jsonb_build_object('error', 'too_early'); end if;
  ball := public.party__landing(l); half := (l->>'half')::float8;
  select g.low, g.high into low, high from public.party__range(r, seat, half) g;
  if p_y is null or p_y <> p_y or p_y < low - 1 or p_y > high + 1
     or clock > at + 1500
     or abs(ball - p_y) > half + 13 + 4
     or (r.t[seat] is not null and abs(p_y - r.y[seat]) > 900 * (at - r.t[seat]) / 1000 + 45) then
    r := public.party__point(r, case when seat < 3 then 2 else 1 end);
  else
    r := public.party__return(r, p_y, p_counter);
    -- Only what still has to be flown is kept.
    r.legs := jsonb_build_array(r.legs->-1);
    r := public.party__fly(r);
  end if;
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

-- "This ball is out." True at once for a bot's announced miss and for the player who
-- missed it, and after a short wait for anybody else.
create or replace function public.party_miss(p_room uuid, p_leg integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer; l jsonb; turn integer;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  l := r.legs->-1; turn := (l->>'turn')::int;
  if r.status <> 'live' or r.paused or l is null or p_leg is distinct from r.leg
     or public.duel__now() < public.party__arrival(l) + (case when turn = seat or l->>'hit' = 'false' then -100 else 1600 end) then
    return public.party__answer(r);
  end if;
  r := public.party__point(r, case when turn < 3 then 2 else 1 end);
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

-- Play one of your own cards against the other team.
create or replace function public.party_card(p_room uuid, p_card text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer; played record;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.status <> 'live' or r.paused or public.duel__now() between (r.mash->>'from')::float8 - 2300 and (r.mash->>'to')::float8 + 1500 then
    return public.party__answer(r) || jsonb_build_object('error', 'not_now');
  end if;
  select * into played from public.party__play(r, seat, p_card, public.duel__now() + 100);
  if not played.done then return public.party__answer(r) || jsonb_build_object('error', 'not_now'); end if;
  r := played.r;
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

-- How often somebody hit the button. Once per mash; more than 15 a second is not human.
create or replace function public.party_mash(p_room uuid, p_n integer, p_count integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer; clock double precision := public.duel__now();
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.status <> 'live' or r.paused or r.mash is null or r.mash ? 'won' or (r.mash->>'n')::int is distinct from p_n
     or r.mash->'c'->(seat - 1) <> 'null'::jsonb or clock < (r.mash->>'to')::float8 - 300 then
    return public.party__answer(r);
  end if;
  r.mash := jsonb_set(r.mash, array['c', (seat - 1)::text], to_jsonb(least(60, greatest(0, coalesce(p_count, 0)))));
  r := public.party__settle(r, false);
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

create or replace function public.party_beat(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.party_rooms; seat integer; changed boolean := false;
begin
  select * into r from public.party_rooms where id = p_room for update;
  seat := public.party__seat(r, me);
  if seat is null then return jsonb_build_object('error', 'not_found'); end if;
  r.seen[seat] := now();
  if public.duel__now() > (r.mash->>'to')::float8 + 1500 and not r.mash ? 'won' then r := public.party__settle(r, true); changed := true; end if;
  for i in 1..4 loop
    if r.users[i] is not null and r.seen[i] < now() - (case r.status when 'live' then interval '15 seconds' else interval '25 seconds' end) then
      r := public.party__drop(r, i); changed := true;
    end if;
  end loop;
  perform public.party__save(r);
  if changed then return public.party__tell(r); end if;
  return public.party__answer(r);
end $$;

create or replace function public.party_leave(p_room uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.party_rooms;
begin
  -- Only this room: a late goodbye must not pull someone out of the next one.
  select * into r from public.party_rooms d where d.id = p_room and d.users @> array[me] for update;
  if not found then return; end if;
  r := public.party__drop(r, public.party__seat(r, me));
  perform public.party__save(r);
  perform public.party__tell(r);
end $$;

-- Another round with the same people and rules, as soon as everyone who stayed agrees.
create or replace function public.party_again(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer; everyone boolean;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.status <> 'done' then return public.party__answer(r); end if;
  if r.kind = 'quick' and public.party__humans(r) < 2 then return public.party__answer(r) || jsonb_build_object('error', 'alone'); end if;
  r.again[seat] := true;
  select bool_and(r.again[i]) into everyone from generate_series(1, 4) i where r.users[i] is not null;
  if everyone then r := public.party__begin(r); end if;
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

-- Back to the room, to change rules or teams.
create or replace function public.party_lobby(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.host <> r.users[seat] then raise exception 'not_the_host' using errcode = '42501'; end if;
  if r.status = 'done' and r.kind = 'custom' then r.status := 'lobby'; r.legs := '[]'; r.again := array[false, false, false, false]; end if;
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

-- Alone against bots there is nobody to keep waiting.
create or replace function public.party_pause(p_room uuid, p_paused boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; seat integer;
begin
  r := public.party__mine(p_room); seat := public.party__seat(r, public.duel__me());
  if r.status = 'live' and r.paused is distinct from p_paused and p_paused is not null and public.party__humans(r) = 1 then
    r.paused := p_paused;
    if p_paused then r.legs := '[]'; r.rally := 0; r.hex := '[]'; if not r.mash ? 'won' then r.mash := null; end if; else r := public.party__serve(r, r.toward, 2700); end if;
  end if;
  perform public.party__save(r);
  return public.party__answer(r);
end $$;

/* GEM ------------------------------------------------------------------------------------ */
-- Only the server function gem-game calls these two. This one says what GEM may know, or
-- nothing when it is not the moment. The limits keep enough Gemini left for the chat.
-- A conversation: a question, three answers and what GEM says to each. All seven or nothing.
create or replace function public.party__gem_lines(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'array' then (
    select case when count(*) = 7 and bool_and(line <> '') then jsonb_agg(line order by o) end
    from (select btrim(left(regexp_replace(e #>> '{}', '[[:cntrl:][:space:]]+', ' ', 'g'), 90)) line, o from jsonb_array_elements(p) with ordinality q(e, o) where jsonb_typeof(e) = 'string') lines) end
$$;

-- p_said: which of the three answers the player gave to the last question.
create or replace function public.party__gem_ask(p_room uuid, p_user uuid, p_said integer default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; team integer; key text; clock double precision := public.duel__now(); hand jsonb;
begin
  select * into r from public.party_rooms d where d.id = p_room and d.users @> array[p_user] for update;
  team := public.party__gem_team(r);
  if team is null or r.status not in ('live', 'done') or r.paused then return null; end if;
  key := r.round || ':' || (r.s1 + r.s2) || ':' || r.status;
  if r.gem->>'key' = key or (r.status = 'live' and clock < (r.gem->>'at')::float8 + 8000) then return null; end if;
  perform pg_advisory_xact_lock(724402);
  delete from public.party_gem_calls where at < now() - interval '1 day';
  if (select count(*) from public.party_gem_calls where at > now() - interval '1 minute') >= 10
    or (select count(*) from public.party_gem_calls) >= 400
    or (select count(*) from public.party_gem_calls where user_id = p_user) >= 150 then return null; end if;
  insert into public.party_gem_calls (user_id) values (p_user);
  update public.party_rooms set gem = r.gem || jsonb_build_object('key', key, 'at', clock) where id = r.id;
  select coalesce(jsonb_agg(distinct c), '[]') into hand from generate_series(team * 2 - 1, team * 2) i, jsonb_array_elements_text(r.cards->(i - 1)) c where r.bots[i] = 5;
  return jsonb_build_object('key', key, 'phase', case when r.status = 'done' then 'einde' when r.s1 + r.s2 = 0 then 'begin' else 'spel' end,
    'size', r.size, 'mine', case team when 1 then r.s1 else r.s2 end, 'theirs', case team when 1 then r.s2 else r.s1 end, 'points', r.rules->'points',
    'said', case when p_said between 0 and 2 then jsonb_build_array(r.gem->'talk'->'nl'->0, r.gem->'talk'->'nl'->(p_said + 1)) end,
    'won', r.winner = team, 'left', r.reason = 'left', 'cards', hand, 'log', coalesce(r.gem->'log', '[]'),
    'charged', exists (select 1 from generate_series(1, 4) i where r.bots[i] = 5 and r.charge[i] >= (r.rules->>'charge')::int and (r.rules->>'charge')::int > 0),
    'partner', case when r.size = 1 then null when r.users[team * 2 - 1] is not null or r.users[team * 2] is not null then 'mens' else 'bot' end);
end $$;

-- What Gemini came up with. Anything unknown is left out, whatever it says.
create or replace function public.party__gem_say(p_room uuid, p_key text, p_plan jsonb) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare r public.party_rooms; nl text; en text;
begin
  select * into r from public.party_rooms d where d.id = p_room for update;
  -- A new game has started or somebody asked again: too late.
  if r.id is null or r.gem->>'key' is distinct from p_key or split_part(p_key, ':', 1) <> r.round::text then return false; end if;
  nl := nullif(btrim(left(regexp_replace(coalesce(p_plan->>'nl', ''), '[[:cntrl:][:space:]]+', ' ', 'g'), 110)), '');
  en := nullif(btrim(left(regexp_replace(coalesce(p_plan->>'en', ''), '[[:cntrl:][:space:]]+', ' ', 'g'), 110)), '');
  r.gem := r.gem || jsonb_build_object('n', floor(public.duel__now()),
    'talk', case when r.status = 'live' and public.party__gem_lines(p_plan->'talk_nl') is not null then jsonb_build_object('nl', public.party__gem_lines(p_plan->'talk_nl'),
      'en', coalesce(public.party__gem_lines(p_plan->'talk_en'), public.party__gem_lines(p_plan->'talk_nl'))) end,
    'nl', coalesce(nl, en), 'en', coalesce(en, nl), 'plan', jsonb_build_object(
    'zone', case when p_plan->>'zone' in ('boven', 'midden', 'onder') then p_plan->>'zone' end,
    'risk', case when p_plan->>'risk' in ('1', '2', '3') then (p_plan->>'risk')::int else 2 end,
    'card', case when p_plan->>'card' in ('trip', 'flip', 'ink', 'pigeons', 'quake') then p_plan->>'card' end,
    'counter', case when p_plan->>'counter' in ('true', 'false') then (p_plan->>'counter')::boolean else true end));
  perform public.party__save(r);
  perform public.party__tell(r);
  return true;
end $$;

/* Quick match: two people who search at the same time, normal rules ------------------------- */
create or replace function public.party_quick(p_first boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); other uuid; r public.party_rooms;
begin
  perform pg_advisory_xact_lock(724401);
  -- Already matched by the other player's call, or back after a reload.
  select * into r from public.party_rooms d where d.users @> array[me] and d.kind = 'quick' and d.status = 'live' limit 1;
  if found then return public.party__answer(r); end if;
  if p_first then
    perform public.party__sweep();
    perform public.party__leave_others(me);
  end if;
  select q.user_id into other from public.duel_queue q where q.user_id <> me and q.seen_at > now() - interval '8 seconds' order by q.joined_at limit 1;
  if other is null then
    insert into public.duel_queue (user_id) values (me) on conflict (user_id) do update set seen_at = now();
    return jsonb_build_object('status', 'waiting');
  end if;
  delete from public.duel_queue where user_id in (me, other);
  insert into public.party_rooms (kind, host, rules, users, seen)
    values ('quick', other, public.party__rules('{}'), array[other, null, me, null]::uuid[], array[now(), null, now(), null]::timestamptz[]) returning * into r;
  r := public.party__begin(r);
  perform public.party__save(r);
  return public.party__tell(r);
end $$;

create or replace function public.party_quick_stop() returns void
language sql volatile security definer set search_path = '' as $$ delete from public.duel_queue where user_id = public.duel__me() $$;

/* The Games page ------------------------------------------------------------------------------ */
create or replace function public.game_board() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'endless', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select g.user_id, p.username, p.avatar_url, p.avatar_position, g.best_score, g.best_edition, g.best_rally
      from public.game_records g join public.profiles p on p.id = g.user_id
      where g.game = 'tegenslag' and g.best_score > 0 order by g.best_score desc, g.updated_at limit 10) x), '[]'::jsonb),
    'duels', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select s.user_id, p.username, p.avatar_url, p.avatar_position, s.wins, s.losses, s.best_streak
      from public.duel_stats s join public.profiles p on p.id = s.user_id
      where s.wins > 0 order by s.wins desc, s.losses, s.updated_at limit 10) x), '[]'::jsonb),
    'record', (select to_jsonb(g) from public.game_records g where g.user_id = public.duel__me() and g.game = 'tegenslag'),
    'stats', (select to_jsonb(s) from public.duel_stats s where s.user_id = public.duel__me()),
    'waiting', (select count(*) from public.duel_queue q where q.seen_at > now() - interval '8 seconds' and q.user_id <> public.duel__me()),
    'resume', (select d.id from public.party_rooms d where d.users @> array[public.duel__me()] and d.status in ('lobby', 'live') order by d.created_at desc limit 1),
    'rooms', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select d.id, p.username, p.avatar_url, p.avatar_position, d.size, (d.rules->>'points')::int as points,
        (select count(*) from generate_series(1, 4) i where (d.size = 2 or i % 2 = 1) and d.users[i] is null and d.bots[i] is null) as free
      from public.party_rooms d join public.profiles p on p.id = d.host
      where d.is_open and d.status = 'lobby' and not d.users @> array[public.duel__me()]
        and (select max(s) from unnest(d.seen) s) > now() - interval '30 seconds'
      order by d.created_at desc limit 12) x where x.free > 0), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select h.id, h.ended_at, h.reason, h.size, h.winner = mine.team as won,
        case mine.team when 1 then h.s1 else h.s2 end as mine, case mine.team when 1 then h.s2 else h.s1 end as theirs,
        (select jsonb_agg(case when h.users[i] is null then case when h.bots[i] = 5 then 'GEM' end else coalesce(p.username, '?') end order by i)
          from generate_series(1, 4) i left join public.profiles p on p.id = h.users[i]
          where (h.size = 2 or i % 2 = 1) and (case when i < 3 then 1 else 2 end) <> mine.team) as foes
      from public.party_results h cross join lateral (select case when array_position(h.users, public.duel__me()) < 3 then 1 else 2 end as team) mine
      where h.users @> array[public.duel__me()] order by h.ended_at desc limit 5) x), '[]'::jsonb))
$$;

/* Realtime ---------------------------------------------------------------------------------------- */
create or replace function public.party_may_join(p_topic text, p_send boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare part text[] := regexp_match(coalesce(p_topic, ''), '^party:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(:live)?$');
begin
  if part is null or (p_send and part[2] is null) then return false; end if;
  return exists (select 1 from public.party_rooms d where d.id = part[1]::uuid and d.users @> array[auth.uid()]);
end $$;

drop policy if exists "Room players listen" on realtime.messages;
create policy "Room players listen" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and public.party_may_join((select realtime.topic()), false));
drop policy if exists "Room players send plates" on realtime.messages;
create policy "Room players send plates" on realtime.messages for insert to authenticated
  with check (extension = 'broadcast' and public.party_may_join((select realtime.topic()), true));

/* Rights --------------------------------------------------------------------------------------------- */
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature, p.proname from pg_proc p
    where p.pronamespace = 'public'::regnamespace and (p.proname like 'party\_%' or p.proname = 'game_board')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    if f.proname not like 'party\_\_%' then execute format('grant execute on function %s to authenticated', f.signature); end if;
  end loop;
end $$;
grant execute on function public.party__gem_ask(uuid, uuid, integer), public.party__gem_say(uuid, text, jsonb) to service_role;

-- The first version of the online duels is replaced by rooms. Its functions stay but can no
-- longer be called. duel_may_join is left alone: the realtime policies still ask it.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('duel_beat', 'duel_hit', 'duel_leave', 'duel_miss', 'duel_queue_join', 'duel_queue_leave', 'duel_queue_wait', 'duel_ready', 'duel_rematch', 'duel_room_create', 'duel_room_join')
  loop execute format('revoke all on function %s from public, anon, authenticated', f.signature); end loop;
end $$;

commit;
