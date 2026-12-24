-- Het Archief: Games / TEGENSLAG (endless records, public and private duels).
--
-- How a duel stays fair without a game server:
--   * Between two plates the ball flies in a straight line, so the server only stores
--     one "leg" (start point, velocity, start time) and can calculate the rest.
--   * The receiving player reports at which height their plate was. The server works out
--     where the ball really is, decides hit or miss, and starts the next leg itself.
--   * Score, winner and statistics are only written by these functions. Clients have no
--     insert, update or delete rights on any of the tables.
--   * One database write per return (about one per second), never one per frame.
-- Plate positions in between are sent over Realtime Broadcast and are decoration only.

begin;

/* Tables -------------------------------------------------------------------- */
create table if not exists public.duel_matches (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('public', 'private')),
  code text,
  status text not null default 'lobby' check (status in ('lobby', 'live', 'done', 'abandoned')),
  p1 uuid not null references public.profiles(id) on delete cascade,
  p2 uuid references public.profiles(id) on delete cascade,
  ready1 boolean not null default false,
  ready2 boolean not null default false,
  s1 smallint not null default 0,
  s2 smallint not null default 0,
  charge1 smallint not null default 0,
  charge2 smallint not null default 0,
  y1 double precision, t1 double precision,
  y2 double precision, t2 double precision,
  leg integer not null default 0,
  ball_x double precision, ball_y double precision, vx double precision, vy double precision,
  t0 double precision, speed double precision,
  last_event text,
  rally integer not null default 0,
  best_rally integer not null default 0,
  hits integer not null default 0,
  winner uuid references public.profiles(id) on delete set null,
  reason text,
  again1 boolean not null default false,
  again2 boolean not null default false,
  next_match uuid references public.duel_matches(id) on delete set null,
  seen1 timestamptz not null default now(),
  seen2 timestamptz,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  check (p1 is distinct from p2)
);
create unique index if not exists duel_matches_open_code on public.duel_matches (code) where status = 'lobby' and code is not null;
create index if not exists duel_matches_p1 on public.duel_matches (p1, created_at desc);
create index if not exists duel_matches_p2 on public.duel_matches (p2, created_at desc);
create index if not exists duel_matches_open on public.duel_matches (status) where status in ('lobby', 'live');
create index if not exists duel_matches_winner on public.duel_matches (winner);
create index if not exists duel_matches_next on public.duel_matches (next_match);

-- The primary key makes a second place in the queue impossible.
create table if not exists public.duel_queue (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);

create table if not exists public.duel_code_attempts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0
);

create table if not exists public.duel_stats (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  wins integer not null default 0,
  losses integer not null default 0,
  streak integer not null default 0,
  best_streak integer not null default 0,
  best_rally integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.game_records (
  user_id uuid not null references public.profiles(id) on delete cascade,
  game text not null,
  best_score integer not null default 0,
  best_edition integer not null default 0,
  best_rally integer not null default 0,
  runs integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);
create index if not exists game_records_top on public.game_records (game, best_score desc);

create table if not exists public.game_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game text not null,
  seed bigint not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score integer
);
create index if not exists game_runs_user on public.game_runs (user_id, started_at desc);

/* Access ---------------------------------------------------------------------- */
alter table public.duel_matches enable row level security;
alter table public.duel_queue enable row level security;
alter table public.duel_code_attempts enable row level security;
alter table public.duel_stats enable row level security;
alter table public.game_records enable row level security;
alter table public.game_runs enable row level security;

revoke all on public.duel_matches, public.duel_queue, public.duel_code_attempts, public.duel_stats, public.game_records, public.game_runs from public, anon, authenticated;
grant select on public.duel_matches, public.duel_stats, public.game_records to authenticated;

-- A match (and so a private room and its code) is only visible to its own players.
drop policy if exists "Players read their own duels" on public.duel_matches;
create policy "Players read their own duels" on public.duel_matches for select to authenticated
  using ((select auth.uid()) = p1 or (select auth.uid()) = p2);
drop policy if exists "Members read duel stats" on public.duel_stats;
create policy "Members read duel stats" on public.duel_stats for select to authenticated using (true);
drop policy if exists "Members read game records" on public.game_records;
create policy "Members read game records" on public.game_records for select to authenticated using (true);
-- duel_queue, duel_code_attempts and game_runs have no policy on purpose: functions only.

/* Helpers (not callable by clients) ---------------------------------------------- */
create or replace function public.duel__now() returns double precision
language sql volatile set search_path = '' as $$ select extract(epoch from clock_timestamp())::double precision * 1000 $$;

-- Straight line between two walls; the same formula as reflect() in tegenslag-engine.js.
create or replace function public.duel__reflect(p_y double precision) returns double precision
language plpgsql immutable set search_path = '' as $$
declare
  span constant double precision := 560 - 26;
  k double precision := (p_y - 13) / (2 * span);
  at double precision;
begin
  at := (k - floor(k)) * 2 * span;
  return 13 + case when at > span then 2 * span - at else at end;
end $$;

create or replace function public.duel__state(m public.duel_matches) returns jsonb
language sql volatile set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'kind', m.kind, 'status', m.status,
    'code', case when m.status = 'lobby' then m.code end,
    'p1', m.p1, 'p2', m.p2, 'ready1', m.ready1, 'ready2', m.ready2,
    's1', m.s1, 's2', m.s2, 'charge1', m.charge1, 'charge2', m.charge2,
    'leg', m.leg, 'bx', m.ball_x, 'by', m.ball_y, 'vx', m.vx, 'vy', m.vy, 't0', m.t0, 'speed', m.speed,
    'event', m.last_event, 'rally', m.rally, 'best_rally', m.best_rally,
    'winner', m.winner, 'reason', m.reason, 'again1', m.again1, 'again2', m.again2, 'next', m.next_match,
    'away1', m.seen1 < now() - interval '8 seconds',
    'away2', m.p2 is not null and coalesce(m.seen2, m.created_at) < now() - interval '8 seconds',
    'now', public.duel__now())
$$;

-- Tell both players. A failing broadcast must never undo a point: clients also poll.
create or replace function public.duel__tell(m public.duel_matches) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare state jsonb := public.duel__state(m);
begin
  begin
    perform realtime.send(state, 'state', 'duel:' || m.id::text, true);
  exception when others then
    raise warning 'duel broadcast: %', sqlerrm;
  end;
  return state;
end $$;

create or replace function public.duel__side(m public.duel_matches, p_user uuid) returns integer
language sql immutable set search_path = '' as $$ select case p_user when m.p1 then 1 when m.p2 then 2 end $$;

create or replace function public.duel__serve(inout m public.duel_matches, p_toward integer, p_delay double precision)
language plpgsql volatile set search_path = '' as $$
declare slope double precision := (random() * 2 - 1) * 0.6;
begin
  m.leg := m.leg + 1;
  m.speed := 520;
  m.ball_x := 500;
  m.ball_y := 560 * (0.3 + random() * 0.4);
  m.vx := m.speed / sqrt(1 + slope * slope) * case p_toward when 1 then -1 else 1 end;
  m.vy := abs(m.vx) * slope;
  m.t0 := public.duel__now() + p_delay;
  m.rally := 0;
  -- Between points a plate may move freely.
  m.t1 := null; m.t2 := null;
end $$;

create or replace function public.duel__save(inout m public.duel_matches)
language plpgsql volatile set search_path = '' as $$
begin
  update public.duel_matches d set
    status = m.status, p2 = m.p2, ready1 = m.ready1, ready2 = m.ready2, s1 = m.s1, s2 = m.s2,
    charge1 = m.charge1, charge2 = m.charge2, y1 = m.y1, t1 = m.t1, y2 = m.y2, t2 = m.t2,
    leg = m.leg, ball_x = m.ball_x, ball_y = m.ball_y, vx = m.vx, vy = m.vy, t0 = m.t0, speed = m.speed,
    last_event = m.last_event, rally = m.rally, best_rally = m.best_rally, hits = m.hits,
    winner = m.winner, reason = m.reason, again1 = m.again1, again2 = m.again2, next_match = m.next_match,
    seen1 = m.seen1, seen2 = m.seen2, started_at = m.started_at, ended_at = m.ended_at
  where d.id = m.id;
end $$;

create or replace function public.duel__count(p_user uuid, p_won boolean, p_rally integer) returns void
language sql volatile set search_path = '' as $$
  insert into public.duel_stats as s (user_id, wins, losses, streak, best_streak, best_rally)
  values (p_user, p_won::int, (not p_won)::int, p_won::int, p_won::int, p_rally)
  on conflict (user_id) do update set
    wins = s.wins + p_won::int,
    losses = s.losses + (not p_won)::int,
    streak = case when p_won then s.streak + 1 else 0 end,
    best_streak = greatest(s.best_streak, case when p_won then s.streak + 1 else 0 end),
    best_rally = greatest(s.best_rally, p_rally),
    updated_at = now()
$$;

-- The only place where a duel gets a winner.
create or replace function public.duel__finish(inout m public.duel_matches, p_winner integer, p_reason text)
language plpgsql volatile set search_path = '' as $$
begin
  if m.status <> 'live' then return; end if;
  m.status := 'done';
  m.winner := case p_winner when 1 then m.p1 else m.p2 end;
  m.reason := p_reason;
  m.ended_at := now();
  m.last_event := 'end';
  -- Someone who leaves before the first point does not change anyone's record.
  if p_reason = 'score' or m.s1 + m.s2 > 0 then
    perform public.duel__count(m.p1, p_winner = 1, m.best_rally);
    perform public.duel__count(m.p2, p_winner = 2, m.best_rally);
  end if;
end $$;

create or replace function public.duel__point(inout m public.duel_matches, p_scorer integer)
language plpgsql volatile set search_path = '' as $$
begin
  if p_scorer = 1 then m.s1 := m.s1 + 1; else m.s2 := m.s2 + 1; end if;
  m.last_event := 'point' || p_scorer;
  if greatest(m.s1, m.s2) >= 7 then
    m := public.duel__finish(m, p_scorer, 'score');
  else
    m := public.duel__serve(m, 3 - p_scorer, 1900);
  end if;
end $$;

-- Opportunistic cleaning: there is no scheduler in this project.
create or replace function public.duel__sweep() returns void
language plpgsql volatile set search_path = '' as $$
declare m public.duel_matches;
begin
  delete from public.duel_queue where seen_at < now() - interval '15 seconds';
  for m in
    select * from public.duel_matches d
    where (d.status = 'lobby' and greatest(d.seen1, coalesce(d.seen2, d.seen1)) < now() - interval '3 minutes')
       or (d.status = 'live' and greatest(d.seen1, coalesce(d.seen2, d.seen1)) < now() - interval '1 minute')
    order by d.created_at limit 20 for update skip locked
  loop
    m.status := 'abandoned'; m.reason := 'empty'; m.ended_at := now(); m.last_event := 'end';
    perform public.duel__save(m);
  end loop;
  delete from public.duel_matches where status = 'abandoned' and ended_at < now() - interval '1 day';
  delete from public.game_runs where started_at < now() - interval '2 days';
end $$;

-- A player sits in one match at a time.
create or replace function public.duel__leave_others(p_user uuid, p_keep uuid default null) returns void
language plpgsql volatile set search_path = '' as $$
declare m public.duel_matches; side integer;
begin
  delete from public.duel_queue where user_id = p_user;
  for m in
    select * from public.duel_matches d
    where d.status in ('lobby', 'live') and (d.p1 = p_user or d.p2 = p_user) and d.id is distinct from p_keep
    order by d.id for update
  loop
    side := public.duel__side(m, p_user);
    if m.status = 'live' then
      m := public.duel__finish(m, 3 - side, 'left');
    elsif side = 2 and m.kind = 'private' then
      m.p2 := null; m.ready2 := false; m.ready1 := false; m.seen2 := null; m.last_event := 'lobby';
    else
      m.status := 'abandoned'; m.reason := 'left'; m.ended_at := now(); m.last_event := 'end';
    end if;
    m := public.duel__save(m);
    perform public.duel__tell(m);
  end loop;
end $$;

create or replace function public.duel__me() returns uuid
language plpgsql stable set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  return me;
end $$;

/* Functions for clients -------------------------------------------------------------- */
-- Public matchmaking. Called every few seconds while waiting; that call is also the heartbeat.
create or replace function public.duel_queue_join() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); other uuid; m public.duel_matches;
begin
  perform pg_advisory_xact_lock(724401);
  perform public.duel__sweep();
  -- Already matched by the other player's call, or back after a reload.
  select * into m from public.duel_matches d
    where d.status in ('lobby', 'live') and d.kind = 'public' and (d.p1 = me or d.p2 = me)
    order by d.created_at desc limit 1;
  if found then return public.duel__state(m); end if;

  perform public.duel__leave_others(me);
  select q.user_id into other from public.duel_queue q
    where q.user_id <> me and q.seen_at > now() - interval '12 seconds'
    order by q.joined_at limit 1;
  if other is null then
    insert into public.duel_queue (user_id) values (me);
    return jsonb_build_object('status', 'waiting');
  end if;
  delete from public.duel_queue where user_id in (me, other);
  insert into public.duel_matches (kind, p1, p2, seen2) values ('public', other, me, now()) returning * into m;
  return public.duel__tell(m);
end $$;

-- Keeps the place in the queue without losing the original joining time.
create or replace function public.duel_queue_wait() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); m public.duel_matches;
begin
  update public.duel_queue set seen_at = now() where user_id = me;
  if found then
    -- Two people who joined at the same moment are paired here.
    perform pg_advisory_xact_lock(724401);
    declare other uuid;
    begin
      select q.user_id into other from public.duel_queue q
        where q.user_id <> me and q.seen_at > now() - interval '12 seconds'
          and exists (select 1 from public.duel_queue mine where mine.user_id = me)
        order by q.joined_at limit 1;
      if other is not null then
        delete from public.duel_queue where user_id in (me, other);
        insert into public.duel_matches (kind, p1, p2, seen2) values ('public', other, me, now()) returning * into m;
        return public.duel__tell(m);
      end if;
    end;
    if exists (select 1 from public.duel_queue where user_id = me) then return jsonb_build_object('status', 'waiting'); end if;
  end if;
  return public.duel_queue_join();
end $$;

create or replace function public.duel_queue_leave() returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.duel_queue where user_id = public.duel__me()
$$;

create or replace function public.duel_room_create() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := public.duel__me();
  letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea; fresh text; m public.duel_matches;
begin
  perform public.duel__sweep();
  perform public.duel__leave_others(me);
  for attempt in 1..8 loop
    -- gen_random_uuid is a cryptographic source, unlike random().
    bytes := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
    fresh := '';
    for i in 0..5 loop fresh := fresh || substr(letters, 1 + (get_byte(bytes, i * 2 + case when i > 2 then 6 else 0 end) % 31), 1); end loop;
    begin
      insert into public.duel_matches (kind, code, p1) values ('private', fresh, me) returning * into m;
      return public.duel__state(m);
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

create or replace function public.duel_room_join(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); tries integer; m public.duel_matches;
begin
  -- Guessing codes is pointless: ten attempts a minute out of 887 million.
  insert into public.duel_code_attempts as a (user_id, attempts) values (me, 1)
  on conflict (user_id) do update set
    attempts = case when a.window_started_at < now() - interval '1 minute' then 1 else a.attempts + 1 end,
    window_started_at = case when a.window_started_at < now() - interval '1 minute' then now() else a.window_started_at end
  returning attempts into tries;
  if tries > 10 then return jsonb_build_object('error', 'too_many'); end if;

  select * into m from public.duel_matches d
    where d.status = 'lobby' and d.kind = 'private' and d.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
    for update;
  if not found or m.seen1 < now() - interval '3 minutes' then return jsonb_build_object('error', 'not_found'); end if;
  if m.p1 = me or m.p2 = me then return public.duel__state(m); end if;
  if m.p2 is not null then return jsonb_build_object('error', 'full'); end if;
  perform public.duel__leave_others(me, m.id);
  m.p2 := me; m.seen2 := now(); m.ready2 := false; m.last_event := 'joined';
  m := public.duel__save(m);
  return public.duel__tell(m);
end $$;

create or replace function public.duel_ready(p_match uuid, p_ready boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); m public.duel_matches; side integer;
begin
  select * into m from public.duel_matches where id = p_match for update;
  side := public.duel__side(m, me);
  if side is null then raise exception 'not_your_match' using errcode = '42501'; end if;
  if m.status <> 'lobby' then return public.duel__state(m); end if;
  if side = 1 then m.ready1 := coalesce(p_ready, false); m.seen1 := now(); else m.ready2 := coalesce(p_ready, false); m.seen2 := now(); end if;
  m.last_event := 'lobby';
  if m.ready1 and m.ready2 and m.p2 is not null
     and m.seen1 > now() - interval '12 seconds' and m.seen2 > now() - interval '12 seconds' then
    m.status := 'live'; m.started_at := now(); m.last_event := 'start';
    m := public.duel__serve(m, 1 + floor(random() * 2)::integer, 7000);
  end if;
  m := public.duel__save(m);
  return public.duel__tell(m);
end $$;

-- The receiver returns the ball. p_y is the height of their plate when the ball arrived.
create or replace function public.duel_hit(p_match uuid, p_leg integer, p_y double precision, p_counter boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := public.duel__me(); m public.duel_matches; side integer;
  plane double precision; travel double precision; arrival double precision; clock double precision := public.duel__now();
  ball double precision; last_y double precision; last_t double precision; charge integer; counter boolean; slope double precision; actual double precision;
begin
  select * into m from public.duel_matches where id = p_match for update;
  side := public.duel__side(m, me);
  if side is null then raise exception 'not_your_match' using errcode = '42501'; end if;
  -- An old or repeated message: just answer with the current state.
  if m.status <> 'live' or p_leg is distinct from m.leg or (m.vx < 0) <> (side = 1) then return public.duel__state(m); end if;

  plane := case side when 1 then 65 else 935 end;
  travel := abs(plane - m.ball_x) / abs(m.vx) * 1000;
  arrival := m.t0 + travel;
  if clock < arrival - 250 then return public.duel__state(m) || jsonb_build_object('error', 'too_early'); end if;

  if side = 1 then m.seen1 := now(); last_y := m.y1; last_t := m.t1; charge := m.charge1;
  else m.seen2 := now(); last_y := m.y2; last_t := m.t2; charge := m.charge2; end if;
  ball := public.duel__reflect(m.ball_y + m.vy * travel / 1000);

  if p_y is null or p_y <> p_y or p_y < 55 or p_y > 505
     or clock > arrival + 1500
     or abs(ball - p_y) > 56 + 13 + 4
     or (last_t is not null and abs(p_y - last_y) > 900 * (arrival - last_t) / 1000 + 45) then
    m := public.duel__point(m, 3 - side);
  else
    counter := coalesce(p_counter, false) and charge >= 4;
    slope := greatest(-1, least(1, (ball - p_y) / 69)) * case when counter then -1.15 else 1 end;
    m.speed := least(1240, m.speed * 1.045);
    actual := m.speed * case when counter then 1.4 else 1 end;
    m.vx := actual / sqrt(1 + slope * slope);
    m.vy := m.vx * slope;
    if side = 2 then m.vx := -m.vx; end if;
    m.ball_x := plane; m.ball_y := ball; m.t0 := arrival; m.leg := m.leg + 1;
    m.hits := m.hits + 1; m.rally := m.rally + 1; m.best_rally := greatest(m.best_rally, m.rally);
    charge := case when counter then 0 else least(4, charge + 1) end;
    if side = 1 then m.y1 := p_y; m.t1 := arrival; m.charge1 := charge; else m.y2 := p_y; m.t2 := arrival; m.charge2 := charge; end if;
    m.last_event := case when counter then 'counter' else 'hit' end || side;
  end if;
  m := public.duel__save(m);
  return public.duel__tell(m);
end $$;

-- The receiver admits a miss at once; the other player may claim it after a grace period.
create or replace function public.duel_miss(p_match uuid, p_leg integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); m public.duel_matches; side integer; receiver integer; arrival double precision;
begin
  select * into m from public.duel_matches where id = p_match for update;
  side := public.duel__side(m, me);
  if side is null then raise exception 'not_your_match' using errcode = '42501'; end if;
  if m.status <> 'live' or p_leg is distinct from m.leg then return public.duel__state(m); end if;
  receiver := case when m.vx < 0 then 1 else 2 end;
  arrival := m.t0 + abs(case receiver when 1 then 65 else 935 end - m.ball_x) / abs(m.vx) * 1000;
  if public.duel__now() < arrival + (case when side = receiver then -100 else 1600 end) then return public.duel__state(m); end if;
  if side = 1 then m.seen1 := now(); else m.seen2 := now(); end if;
  m := public.duel__point(m, 3 - receiver);
  m := public.duel__save(m);
  return public.duel__tell(m);
end $$;

-- Heartbeat and safety net: returns the state and ends duels that lost a player.
create or replace function public.duel_beat(p_match uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); m public.duel_matches; side integer; other timestamptz;
begin
  select * into m from public.duel_matches where id = p_match for update;
  side := public.duel__side(m, me);
  if side is null then return jsonb_build_object('error', 'not_found'); end if;
  if side = 1 then m.seen1 := now(); other := m.seen2; else m.seen2 := now(); other := m.seen1; end if;
  if m.status = 'live' and other < now() - interval '15 seconds' then
    m := public.duel__finish(m, side, 'left');
    m := public.duel__save(m);
    return public.duel__tell(m);
  elsif m.status = 'lobby' and m.kind = 'public' and other < now() - interval '15 seconds' then
    m.status := 'abandoned'; m.reason := 'left'; m.ended_at := now(); m.last_event := 'end';
    m := public.duel__save(m);
    return public.duel__tell(m);
  elsif m.status = 'lobby' and side = 1 and m.p2 is not null and other < now() - interval '20 seconds' then
    m.p2 := null; m.ready2 := false; m.seen2 := null; m.last_event := 'lobby';
  end if;
  m := public.duel__save(m);
  return public.duel__state(m);
end $$;

create or replace function public.duel_leave(p_match uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); m public.duel_matches;
begin
  perform public.duel__leave_others(me);
  -- Leaving the result screen also withdraws a request for a rematch.
  select * into m from public.duel_matches where id = p_match and status = 'done' and next_match is null and (p1 = me or p2 = me) for update;
  if found then
    if m.p1 = me then m.again1 := false; else m.again2 := false; end if;
    m.last_event := 'gone' || public.duel__side(m, me);
    m := public.duel__save(m);
    perform public.duel__tell(m);
  end if;
end $$;

create or replace function public.duel_rematch(p_match uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); m public.duel_matches; fresh public.duel_matches;
begin
  select * into m from public.duel_matches where id = p_match for update;
  if public.duel__side(m, me) is null then raise exception 'not_your_match' using errcode = '42501'; end if;
  if m.status <> 'done' or m.next_match is not null then return public.duel__state(m); end if;
  if m.ended_at < now() - interval '3 minutes' then return public.duel__state(m) || jsonb_build_object('error', 'too_late'); end if;
  if m.p1 = me then m.again1 := true; else m.again2 := true; end if;
  m.last_event := 'again';
  if m.again1 and m.again2 then
    perform public.duel__leave_others(m.p1);
    perform public.duel__leave_others(m.p2);
    -- Both said yes, so the next match starts at once.
    insert into public.duel_matches (kind, status, p1, p2, ready1, ready2, seen2, started_at, last_event)
      values (m.kind, 'live', m.p1, m.p2, true, true, now(), now(), 'start') returning * into fresh;
    fresh := public.duel__serve(fresh, 1 + floor(random() * 2)::integer, 7500);
    fresh := public.duel__save(fresh);
    m.next_match := fresh.id;
  end if;
  m := public.duel__save(m);
  return public.duel__tell(m);
end $$;

-- Everything the Games page shows, in one call. Names come from public profiles.
create or replace function public.game_board() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'endless', coalesce((select jsonb_agg(to_jsonb(t)) from (
      select r.user_id, p.username, p.avatar_url, p.avatar_position, r.best_score, r.best_edition, r.best_rally
      from public.game_records r join public.profiles p on p.id = r.user_id
      where r.game = 'tegenslag' and r.best_score > 0 order by r.best_score desc, r.updated_at limit 10) t), '[]'::jsonb),
    'duels', coalesce((select jsonb_agg(to_jsonb(t)) from (
      select s.user_id, p.username, p.avatar_url, p.avatar_position, s.wins, s.losses, s.best_streak
      from public.duel_stats s join public.profiles p on p.id = s.user_id
      where s.wins > 0 order by s.wins desc, s.losses, s.updated_at limit 10) t), '[]'::jsonb),
    'record', (select to_jsonb(r) from public.game_records r where r.user_id = public.duel__me() and r.game = 'tegenslag'),
    'stats', (select to_jsonb(s) from public.duel_stats s where s.user_id = public.duel__me()),
    'waiting', (select count(*) from public.duel_queue q where q.seen_at > now() - interval '12 seconds' and q.user_id <> public.duel__me()),
    'history', coalesce((select jsonb_agg(to_jsonb(t)) from (
      select d.id, d.ended_at, d.reason, d.winner = public.duel__me() as won,
        case when d.p1 = public.duel__me() then d.s1 else d.s2 end as mine,
        case when d.p1 = public.duel__me() then d.s2 else d.s1 end as theirs, p.username
      from public.duel_matches d join public.profiles p on p.id = case when d.p1 = public.duel__me() then d.p2 else d.p1 end
      where d.status = 'done' and (d.p1 = public.duel__me() or d.p2 = public.duel__me())
      order by d.ended_at desc limit 5) t), '[]'::jsonb))
$$;

/* Endless: the server hands out the seed, the edge function replays the run -------------- */
create or replace function public.game_run_start() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.game_runs;
begin
  if (select count(*) from public.game_runs where user_id = me and started_at > now() - interval '1 minute') >= 20 then
    return jsonb_build_object('error', 'too_many');
  end if;
  insert into public.game_runs (user_id, game, seed) values (me, 'tegenslag', floor(random() * 4294967295)::bigint) returning * into r;
  return jsonb_build_object('id', r.id, 'seed', r.seed);
end $$;

-- Service role only (edge function game-score), after the run has been replayed.
create or replace function public.game_run_seed(p_run uuid, p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('seed', r.seed, 'age', extract(epoch from now() - r.started_at))
  from public.game_runs r where r.id = p_run and r.user_id = p_user and r.finished_at is null
$$;
create or replace function public.game_run_finish(p_run uuid, p_user uuid, p_score integer, p_edition integer, p_rally integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare previous integer; result public.game_records;
begin
  update public.game_runs set finished_at = now(), score = p_score
    where id = p_run and user_id = p_user and finished_at is null;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  select best_score into previous from public.game_records where user_id = p_user and game = 'tegenslag' for update;
  insert into public.game_records as g (user_id, game, best_score, best_edition, best_rally, runs)
    values (p_user, 'tegenslag', p_score, p_edition, p_rally, 1)
  on conflict (user_id, game) do update set
    best_score = greatest(g.best_score, excluded.best_score),
    best_edition = greatest(g.best_edition, excluded.best_edition),
    best_rally = greatest(g.best_rally, excluded.best_rally),
    runs = g.runs + 1, updated_at = case when excluded.best_score > g.best_score then now() else g.updated_at end
  returning * into result;
  return jsonb_build_object('score', p_score, 'record', p_score > coalesce(previous, 0), 'best', result.best_score, 'previous', coalesce(previous, 0));
end $$;

/* Realtime: private topics, players only ------------------------------------------------- */
--   duel:<id>        state, sent by the database; players can only listen
--   duel:<id>:live   plate positions, sent by the players
create or replace function public.duel_may_join(p_topic text, p_send boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare part text[] := regexp_match(coalesce(p_topic, ''), '^duel:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(:live)?$');
begin
  if part is null or (p_send and part[2] is null) then return false; end if;
  return exists (select 1 from public.duel_matches d where d.id = part[1]::uuid and auth.uid() in (d.p1, d.p2));
end $$;

drop policy if exists "Duel players listen" on realtime.messages;
create policy "Duel players listen" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and public.duel_may_join((select realtime.topic()), false));
drop policy if exists "Duel players send plates" on realtime.messages;
create policy "Duel players send plates" on realtime.messages for insert to authenticated
  with check (extension = 'broadcast' and public.duel_may_join((select realtime.topic()), true));

/* Rights on functions ---------------------------------------------------------------------- */
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature, p.proname from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (p.proname like 'duel\_%' or p.proname in ('game_board', 'game_run_start', 'game_run_seed', 'game_run_finish'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    if f.proname in ('duel_queue_join', 'duel_queue_wait', 'duel_queue_leave', 'duel_room_create', 'duel_room_join', 'duel_ready',
                     'duel_hit', 'duel_miss', 'duel_beat', 'duel_leave', 'duel_rematch', 'duel_may_join', 'game_board', 'game_run_start') then
      execute format('grant execute on function %s to authenticated', f.signature);
    elsif f.proname in ('game_run_seed', 'game_run_finish') then
      execute format('grant execute on function %s to service_role', f.signature);
    end if;
  end loop;
end $$;

commit;
