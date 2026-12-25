-- Het Archief: football rooms. Eleven against eleven, up to eight people, the other
-- men are bots or GEM. Run after games-kamers.sql; safe to run again.
--
-- The match itself runs in the browser of one of the players (the runner), because a
-- database cannot play sixty moments a second. So a result is only as honest as that
-- browser: football is friendly and never touches the rankings or statistics of TEGENSLAG.
-- What the database does guard: who is in a room, who may send as which seat, who runs the
-- match, and that a result is possible at all (see voetbal_score).
begin;

create table if not exists public.voetbal_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  is_open boolean not null default false,
  status text not null default 'lobby' check (status in ('lobby', 'live', 'done')),
  host uuid not null references public.profiles(id) on delete cascade,
  rules jsonb not null default '{}',
  -- Seats 1 to 4 are team 1, seats 5 to 8 team 2.
  users uuid[] not null default array_fill(null::uuid, array[8]),
  seen timestamptz[] not null default array_fill(null::timestamptz, array[8]),
  again boolean[] not null default array_fill(false, array[8]),
  -- Who plays the other men of each team: 1 to 4 a bot, 5 is GEM, 6 is a mix.
  fill smallint[] not null default array[2, 2]::smallint[],
  runner smallint,
  round integer not null default 0,
  seed bigint not null default 1,
  s1 smallint not null default 0, s2 smallint not null default 0,
  p1 smallint not null default 0, p2 smallint not null default 0,
  minute smallint not null default 0,
  winner smallint,
  log jsonb not null default '[]',
  gem jsonb not null default '{}',
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz
);
-- Which footballer each seat is, 1 to 10: a person stays the same one for the whole match.
alter table public.voetbal_rooms add column if not exists spots smallint[] not null default array[9, 6, 8, 10, 9, 6, 8, 10]::smallint[];
create unique index if not exists voetbal_rooms_code on public.voetbal_rooms (code);
create index if not exists voetbal_rooms_users on public.voetbal_rooms using gin (users);
create index if not exists voetbal_rooms_host on public.voetbal_rooms (host);

create table if not exists public.voetbal_results (
  id uuid primary key default gen_random_uuid(),
  room uuid not null,
  round integer not null,
  ended_at timestamptz not null default now(),
  users uuid[] not null,
  fill smallint[] not null,
  mode text not null,
  s1 smallint not null, s2 smallint not null, p1 smallint not null, p2 smallint not null,
  winner smallint not null,
  log jsonb not null,
  unique (room, round)
);
create index if not exists voetbal_results_users on public.voetbal_results using gin (users);

alter table public.voetbal_rooms enable row level security;
alter table public.voetbal_results enable row level security;
revoke all on public.voetbal_rooms, public.voetbal_results from public, anon, authenticated;

/* Small helpers ----------------------------------------------------------------- */
-- Whatever a browser sends, only known choices are kept.
create or replace function public.voetbal__rules(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'mode', case when p->>'mode' in ('match', 'pens', 'both') then p->>'mode' else 'both' end,
    'minutes', case when p->>'minutes' in ('2', '4', '6', '10') then (p->>'minutes')::int else 4 end,
    'ref', case when p->>'ref' in ('0', '1', '2') then (p->>'ref')::int else 1 end,
    'offside', coalesce(p->>'offside' <> 'false', true),
    -- The van, the stands, the rules nobody asked for, and people who just drop.
    'bus', coalesce(p->>'bus' <> 'false', true), 'riot', coalesce(p->>'riot' <> 'false', true),
    'laws', coalesce(p->>'laws' <> 'false', true), 'fits', coalesce(p->>'fits' <> 'false', true), 'front', coalesce(p->>'front' <> 'false', true),
    'shade', coalesce(p->>'shade' <> 'false', true), 'drop', coalesce(p->>'drop' <> 'false', true))
$$;

create or replace function public.voetbal__state(r public.voetbal_rooms) returns jsonb
language sql volatile set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'open', r.is_open, 'status', r.status, 'host', r.host, 'rules', r.rules,
    'users', to_jsonb(r.users), 'again', to_jsonb(r.again), 'fill', to_jsonb(r.fill), 'spots', to_jsonb(r.spots), 'runner', r.runner, 'round', r.round, 'seed', r.seed,
    's1', r.s1, 's2', r.s2, 'p1', r.p1, 'p2', r.p2, 'minute', r.minute, 'winner', r.winner, 'log', r.log,
    'gem', case when 5 = any(r.fill) or 6 = any(r.fill) then r.gem - 'key' - 'at' end,
    'away', (select jsonb_agg(r.users[i] is not null and coalesce(r.seen[i], r.created_at) < now() - interval '9 seconds' order by i) from generate_series(1, 8) i),
    'now', public.duel__now())
$$;
-- The code is only given to someone who asks as a member, never broadcast.
create or replace function public.voetbal__answer(r public.voetbal_rooms) returns jsonb
language sql volatile set search_path = '' as $$ select public.voetbal__state(r) || jsonb_build_object('code', r.code) $$;

create or replace function public.voetbal__save(r public.voetbal_rooms) returns void
language sql volatile set search_path = '' as $$
  update public.voetbal_rooms set code = r.code, is_open = r.is_open, status = r.status, host = r.host, rules = r.rules, users = r.users, seen = r.seen, again = r.again,
    fill = r.fill, spots = r.spots, runner = r.runner, round = r.round, seed = r.seed, s1 = r.s1, s2 = r.s2, p1 = r.p1, p2 = r.p2, minute = r.minute, winner = r.winner, log = r.log, gem = r.gem,
    started_at = r.started_at, ended_at = r.ended_at where id = r.id
$$;
create or replace function public.voetbal__tell(r public.voetbal_rooms) returns jsonb
language plpgsql volatile set search_path = '' as $$
begin
  perform realtime.send(public.voetbal__state(r), 'state', 'voetbal:' || r.id, true);
  return public.voetbal__answer(r);
end $$;

create or replace function public.voetbal__seat(r public.voetbal_rooms, p_user uuid) returns integer
language sql immutable set search_path = '' as $$ select array_position(r.users, p_user) $$;

-- Somebody goes. The host's chair and the match itself pass to who is still there.
create or replace function public.voetbal__drop(inout r public.voetbal_rooms, p_seat integer)
language plpgsql volatile set search_path = '' as $$
declare gone uuid := r.users[p_seat]; next integer;
begin
  r.users[p_seat] := null; r.seen[p_seat] := null; r.again[p_seat] := false;
  select i into next from generate_series(1, 8) i where r.users[i] is not null order by r.seen[i] < now() - interval '7 seconds', i limit 1;
  if next is null then
    -- Nobody left: the sweep clears it away.
    if r.status = 'live' then r.status := 'done'; r.ended_at := now(); end if;
    r.is_open := false;
    return;
  end if;
  if r.host = gone then r.host := r.users[next]; end if;
  if r.runner = p_seat then r.runner := next; end if;
end $$;

-- The place somebody wants, or the first free one when a team mate already has it.
create or replace function public.voetbal__place(r public.voetbal_rooms, p_seat integer, p_want integer) returns smallint
language sql immutable set search_path = '' as $$
  select w::smallint from unnest(array[p_want, 9, 6, 8, 10, 5, 7, 1, 4, 2, 3]) with ordinality q(w, o)
  where w between 1 and 10 and not exists (select 1 from generate_series((p_seat - 1) / 4 * 4 + 1, (p_seat - 1) / 4 * 4 + 4) i where i <> p_seat and r.users[i] is not null and r.spots[i] = w)
  order by o limit 1
$$;

create or replace function public.voetbal__leave_others(p_user uuid, p_keep uuid default null) returns void
language plpgsql volatile set search_path = '' as $$
declare r public.voetbal_rooms;
begin
  for r in select * from public.voetbal_rooms d where d.users @> array[p_user] and d.id is distinct from p_keep order by d.id for update loop
    r := public.voetbal__drop(r, public.voetbal__seat(r, p_user));
    perform public.voetbal__save(r);
    perform public.voetbal__tell(r);
  end loop;
end $$;

create or replace function public.voetbal__mine(p_room uuid) returns public.voetbal_rooms
language plpgsql volatile set search_path = '' as $$
declare me uuid := public.duel__me(); r public.voetbal_rooms; seat integer;
begin
  select * into r from public.voetbal_rooms where id = p_room for update;
  seat := public.voetbal__seat(r, me);
  if seat is null then raise exception 'not_your_room' using errcode = '42501'; end if;
  r.seen[seat] := now();
  return r;
end $$;
create or replace function public.voetbal__hosted(p_room uuid) returns public.voetbal_rooms
language plpgsql volatile set search_path = '' as $$
declare r public.voetbal_rooms := public.voetbal__mine(p_room);
begin
  if r.host <> public.duel__me() then raise exception 'not_the_host' using errcode = '42501'; end if;
  return r;
end $$;

create or replace function public.voetbal__begin(inout r public.voetbal_rooms)
language plpgsql volatile set search_path = '' as $$
begin
  r.status := 'live'; r.round := r.round + 1; r.seed := 1 + floor(random() * 4294967290)::bigint;
  r.s1 := 0; r.s2 := 0; r.p1 := 0; r.p2 := 0; r.minute := 0; r.winner := null; r.log := '[]'; r.gem := '{}';
  r.again := array_fill(false, array[8]); r.started_at := now(); r.ended_at := null;
  r.runner := public.voetbal__seat(r, r.host);
end $$;

/* What a browser may call --------------------------------------------------------------- */
create or replace function public.voetbal_open(p_rules jsonb, p_fill smallint[], p_open boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.voetbal_rooms;
begin
  delete from public.voetbal_rooms d where coalesce((select max(s) from unnest(d.seen) s), d.created_at) < now() - interval '3 minutes';
  delete from public.voetbal_results where ended_at < now() - interval '180 days';
  perform public.voetbal__leave_others(me);
  for attempt in 1..8 loop
    begin
      insert into public.voetbal_rooms (code, host, rules, fill, is_open, users, seen)
        values (public.party__code(), me, public.voetbal__rules(p_rules),
          array[greatest(1, least(6, coalesce(p_fill[1], 2))), greatest(1, least(6, coalesce(p_fill[2], 2)))]::smallint[], coalesce(p_open, false),
          array[me, null, null, null, null, null, null, null]::uuid[], array[now(), null, null, null, null, null, null, null]::timestamptz[]) returning * into r;
      return public.voetbal__answer(r);
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

-- Coming in is also possible while the match is being played: you take over a bot.
create or replace function public.voetbal_join(p_code text default null, p_room uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); tries integer; r public.voetbal_rooms; seat integer;
begin
  if p_room is null then
    insert into public.duel_code_attempts as a (user_id, attempts) values (me, 1)
    on conflict (user_id) do update set
      attempts = case when a.window_started_at < now() - interval '1 minute' then 1 else a.attempts + 1 end,
      window_started_at = case when a.window_started_at < now() - interval '1 minute' then now() else a.window_started_at end
    returning attempts into tries;
    if tries > 10 then return jsonb_build_object('error', 'too_many'); end if;
    select * into r from public.voetbal_rooms d where d.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  else
    select * into r from public.voetbal_rooms d where d.id = p_room and (d.is_open or d.users @> array[me]) for update;
  end if;
  if r.id is null or coalesce((select max(s) from unnest(r.seen) s), r.created_at) < now() - interval '3 minutes' then return jsonb_build_object('error', 'not_found'); end if;
  seat := public.voetbal__seat(r, me);
  if seat is null then
    -- The team with the fewest people first; friends usually want to play each other.
    select i into seat from generate_series(1, 8) i where r.users[i] is null
      order by (select count(u) from unnest(r.users[(i - 1) / 4 * 4 + 1:(i - 1) / 4 * 4 + 4]) u), i desc limit 1;
    if seat is null then return jsonb_build_object('error', 'full'); end if;
    select ((seat - 1) / 4) * 4 + min(k) into seat from generate_series(1, 4) k where r.users[((seat - 1) / 4) * 4 + k] is null;
    perform public.voetbal__leave_others(me, r.id);
    r.users[seat] := me; r.again[seat] := false; r.spots[seat] := public.voetbal__place(r, seat, r.spots[seat]);
  end if;
  r.seen[seat] := now();
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

-- To the other team, or back.
create or replace function public.voetbal_side(p_room uuid, p_team integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; seat integer; target integer;
begin
  r := public.voetbal__mine(p_room); seat := public.voetbal__seat(r, public.duel__me());
  if r.status = 'lobby' and p_team in (1, 2) and (seat - 1) / 4 + 1 <> p_team then
    select min(i) into target from generate_series(p_team * 4 - 3, p_team * 4) i where r.users[i] is null;
    if target is not null then r.spots[target] := public.voetbal__place(r, target, r.spots[seat]); r.users[target] := r.users[seat]; r.seen[target] := now(); r.users[seat] := null; r.seen[seat] := null; end if;
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

-- Another place in your own team, if nobody has it.
create or replace function public.voetbal_spot(p_room uuid, p_spot integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; seat integer;
begin
  r := public.voetbal__mine(p_room); seat := public.voetbal__seat(r, public.duel__me());
  if r.status = 'lobby' and p_spot between 1 and 10 and public.voetbal__place(r, seat, p_spot) = p_spot then r.spots[seat] := p_spot; end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

create or replace function public.voetbal_kick(p_room uuid, p_seat integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms;
begin
  r := public.voetbal__hosted(p_room);
  if r.status = 'lobby' and p_seat between 1 and 8 and r.users[p_seat] is not null and r.users[p_seat] <> r.host then
    r := public.voetbal__drop(r, p_seat);
    r.code := public.party__code();
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

create or replace function public.voetbal_setup(p_room uuid, p_rules jsonb, p_fill smallint[], p_open boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms;
begin
  r := public.voetbal__hosted(p_room);
  if r.status = 'lobby' then
    r.rules := public.voetbal__rules(p_rules);
    r.fill := array[greatest(1, least(6, coalesce(p_fill[1], 2))), greatest(1, least(6, coalesce(p_fill[2], 2)))]::smallint[];
    r.is_open := coalesce(p_open, false);
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

create or replace function public.voetbal_start(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms;
begin
  r := public.voetbal__hosted(p_room);
  if r.status = 'lobby' then
    for i in 1..8 loop if r.users[i] is not null and r.seen[i] < now() - interval '15 seconds' then r := public.voetbal__drop(r, i); end if; end loop;
    r := public.voetbal__begin(r);
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

create or replace function public.voetbal_beat(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.voetbal_rooms; seat integer; next integer; changed boolean := false;
begin
  select * into r from public.voetbal_rooms where id = p_room for update;
  seat := public.voetbal__seat(r, me);
  if seat is null then return jsonb_build_object('error', 'not_found'); end if;
  r.seen[seat] := now();
  for i in 1..8 loop
    if r.users[i] is not null and r.seen[i] < now() - interval '25 seconds' then r := public.voetbal__drop(r, i); changed := true; end if;
  end loop;
  -- The one who runs the match has gone quiet: somebody else goes on with it.
  if r.status = 'live' and r.seen[r.runner] < now() - interval '7 seconds' then r.runner := seat; changed := true; end if;
  perform public.voetbal__save(r);
  if changed then return public.voetbal__tell(r); end if;
  return public.voetbal__answer(r);
end $$;

create or replace function public.voetbal_leave(p_room uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.voetbal_rooms;
begin
  select * into r from public.voetbal_rooms d where d.id = p_room and d.users @> array[me] for update;
  if not found then return; end if;
  r := public.voetbal__drop(r, public.voetbal__seat(r, me));
  perform public.voetbal__save(r);
  perform public.voetbal__tell(r);
end $$;

-- What happened so far, from the browser that runs the match. Only that one is believed, a
-- score only goes up, and a match cannot be over sooner than it could have been played.
create or replace function public.voetbal_score(p_room uuid, p_round integer, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; seat integer; a integer; b integer; c integer; d integer; since double precision; moments jsonb;
begin
  r := public.voetbal__mine(p_room); seat := public.voetbal__seat(r, public.duel__me());
  if r.status <> 'live' or p_round is distinct from r.round or seat is distinct from r.runner::int then return public.voetbal__answer(r); end if;
  if exists (select 1 from unnest(array['s1', 's2', 'p1', 'p2', 'minute']) k where coalesce(p->>k, '') !~ '^\d{1,3}$') then return public.voetbal__answer(r) || jsonb_build_object('error', 'invalid'); end if;
  a := (p->>'s1')::int; b := (p->>'s2')::int; c := (p->>'p1')::int; d := (p->>'p2')::int;
  since := extract(epoch from now() - r.started_at);
  -- A goal takes a kick-off and a celebration: never more than one every five seconds.
  if a < r.s1 or b < r.s2 or c < r.p1 or d < r.p2 or a + b > since / 5 + 1 or c + d > since / 3 + 1 then return public.voetbal__answer(r) || jsonb_build_object('error', 'invalid'); end if;
  select coalesce(jsonb_agg(jsonb_build_array((e->>0)::int, e->>1, (e->>2)::int, (e->>3)::int) order by o), '[]') into moments
    from (select e, o from jsonb_array_elements(case when jsonb_typeof(p->'log') = 'array' then p->'log' else '[]' end) with ordinality q(e, o)
      where jsonb_typeof(e) = 'array' and e->>0 ~ '^\d{1,3}$' and e->>1 in ('goal', 'own', 'yellow', 'red', 'penalty') and e->>2 ~ '^-?\d{1,2}$' and e->>3 ~ '^-?\d{1,2}$' order by o limit 60) q;
  r.s1 := a; r.s2 := b; r.p1 := c; r.p2 := d; r.minute := least(120, (p->>'minute')::int); r.log := moments;
  -- When nobody of a team is left standing it stops sooner, but never within three quarters of a minute.
  if p->'over' = 'true' and since > (case when r.rules->>'mode' = 'pens' then 12 when p->'wiped' = 'true' then 45 else (r.rules->>'minutes')::int * 60 end) then
    r.status := 'done'; r.ended_at := now();
    r.winner := case when a + c * .01 > b + d * .01 then 1 when b + d * .01 > a + c * .01 then 2 else 0 end;
    insert into public.voetbal_results (room, round, users, fill, mode, s1, s2, p1, p2, winner, log)
      values (r.id, r.round, r.users, r.fill, r.rules->>'mode', a, b, c, d, r.winner, moments) on conflict (room, round) do nothing;
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

create or replace function public.voetbal_again(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; everyone boolean;
begin
  r := public.voetbal__mine(p_room);
  if r.status = 'done' then
    r.again[public.voetbal__seat(r, public.duel__me())] := true;
    select bool_and(r.again[i]) into everyone from generate_series(1, 8) i where r.users[i] is not null;
    if everyone then r := public.voetbal__begin(r); end if;
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

create or replace function public.voetbal_lobby(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms;
begin
  r := public.voetbal__hosted(p_room);
  if r.status = 'done' then r.status := 'lobby'; r.again := array_fill(false, array[8]); end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

-- For the Games page: open rooms, your own room and your last matches.
create or replace function public.voetbal_board() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'resume', (select d.id from public.voetbal_rooms d where d.users @> array[public.duel__me()] and d.status in ('lobby', 'live') order by d.created_at desc limit 1),
    'rooms', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select d.id, p.username, p.avatar_url, p.avatar_position, d.status, d.rules->>'mode' as mode, (select count(u) from unnest(d.users) u) as people
      from public.voetbal_rooms d join public.profiles p on p.id = d.host
      where d.is_open and d.status in ('lobby', 'live') and not d.users @> array[public.duel__me()] and (select max(s) from unnest(d.seen) s) > now() - interval '30 seconds'
        and (select count(u) from unnest(d.users) u) < 8 order by d.created_at desc limit 12) x), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select h.id, h.ended_at, h.mode, mine.team, h.s1, h.s2, h.p1, h.p2, h.winner,
        (select jsonb_agg(p.username) from generate_series(1, 8) i join public.profiles p on p.id = h.users[i] where (i - 1) / 4 + 1 <> mine.team) as foes, h.fill[3 - mine.team] as foe_fill
      from public.voetbal_results h cross join lateral (select (array_position(h.users, public.duel__me()) - 1) / 4 + 1 as team) mine
      where h.users @> array[public.duel__me()] order by h.ended_at desc limit 5) x), '[]'::jsonb))
$$;

/* GEM ------------------------------------------------------------------------------------ */
-- Only the server function voetbal-gem calls these two. Shares its limits with TEGENSLAG.
drop function if exists public.voetbal__gem_ask(uuid, uuid, integer);
create or replace function public.voetbal__gem_ask(p_room uuid, p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; team integer; key text; clock double precision := public.duel__now();
begin
  select * into r from public.voetbal_rooms d where d.id = p_room and d.users @> array[p_user] for update;
  team := case when r.fill[2] >= 5 then 2 when r.fill[1] >= 5 then 1 end;
  if team is null or r.status not in ('live', 'done') then return null; end if;
  -- Once per goal, card or quarter of an hour on the clock.
  key := r.round || ':' || (r.s1 + r.s2 + r.p1 + r.p2) || ':' || jsonb_array_length(r.log) || ':' || r.minute / 15 || ':' || r.status;
  if r.gem->>'key' = key or (r.status = 'live' and clock < (r.gem->>'at')::float8 + 14000) then return null; end if;
  perform pg_advisory_xact_lock(724402);
  delete from public.party_gem_calls where at < now() - interval '1 day';
  if (select count(*) from public.party_gem_calls where at > now() - interval '1 minute') >= 10
    or (select count(*) from public.party_gem_calls) >= 400
    or (select count(*) from public.party_gem_calls where user_id = p_user) >= 150 then return null; end if;
  insert into public.party_gem_calls (user_id) values (p_user);
  update public.voetbal_rooms set gem = r.gem || jsonb_build_object('key', key, 'at', clock) where id = r.id;
  return jsonb_build_object('key', key, 'phase', case when r.status = 'done' then 'einde' when r.log = '[]' and r.minute < 5 then 'begin' else 'spel' end,
    'mode', r.rules->>'mode', 'team', team, 'minute', r.minute, 'mine', case team when 1 then r.s1 else r.s2 end, 'theirs', case team when 1 then r.s2 else r.s1 end,
    'pens', case when r.p1 + r.p2 > 0 then jsonb_build_array(case team when 1 then r.p1 else r.p2 end, case team when 1 then r.p2 else r.p1 end) end,
    'won', r.winner = team, 'draw', r.winner = 0, 'log', r.log);
end $$;

create or replace function public.voetbal__gem_say(p_room uuid, p_key text, p_plan jsonb) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; nl text; en text;
begin
  select * into r from public.voetbal_rooms d where d.id = p_room for update;
  if r.id is null or r.gem->>'key' is distinct from p_key or split_part(p_key, ':', 1) <> r.round::text then return false; end if;
  nl := nullif(btrim(left(regexp_replace(coalesce(p_plan->>'nl', ''), '[[:cntrl:][:space:]]+', ' ', 'g'), 110)), '');
  en := nullif(btrim(left(regexp_replace(coalesce(p_plan->>'en', ''), '[[:cntrl:][:space:]]+', ' ', 'g'), 110)), '');
  r.gem := r.gem || jsonb_build_object('n', floor(public.duel__now()),
    'nl', coalesce(nl, en), 'en', coalesce(en, nl), 'plan', jsonb_build_object(
    'zone', case when p_plan->>'zone' in ('boven', 'midden', 'onder') then p_plan->>'zone' end,
    'risk', case when p_plan->>'risk' in ('1', '2', '3') then (p_plan->>'risk')::int else 2 end,
    'counter', case when p_plan->>'counter' in ('true', 'false') then (p_plan->>'counter')::boolean else true end));
  perform public.voetbal__save(r);
  perform public.voetbal__tell(r);
  return true;
end $$;

/* What they say to each other ------------------------------------------------------------- */
-- Only the server function voetbal-praat calls these two. The browser that runs the match asks, with
-- nothing but numbers. Shares the limits above, and always leaves something for GEM itself.
alter table public.voetbal_rooms add column if not exists talk_at double precision not null default 0;
create or replace function public.voetbal__talk_ask(p_room uuid, p_user uuid, p_facts jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; clock double precision := public.duel__now(); facts jsonb := '{}'; k text;
begin
  select * into r from public.voetbal_rooms d where d.id = p_room and d.users @> array[p_user] for update;
  if r.id is null or r.status <> 'live' or r.runner is null or r.users[r.runner] is distinct from p_user or clock < r.talk_at + 55000 then return null; end if;
  perform pg_advisory_xact_lock(724402);
  delete from public.party_gem_calls where at < now() - interval '1 day';
  if (select count(*) from public.party_gem_calls where at > now() - interval '1 minute') >= 8
    or (select count(*) from public.party_gem_calls) >= 320
    or (select count(*) from public.party_gem_calls where user_id = p_user) >= 110 then return null; end if;
  insert into public.party_gem_calls (user_id) values (p_user);
  update public.voetbal_rooms set talk_at = clock where id = r.id;
  foreach k in array array['dead', 'broken', 'limbs', 'law'] loop
    if jsonb_typeof(p_facts->k) = 'number' then facts := facts || jsonb_build_object(k, least(greatest(floor((p_facts->>k)::numeric), 0), case k when 'law' then 6 else 99 end)); end if;
  end loop;
  foreach k in array array['van', 'riot', 'pole', 'bare', 'fit', 'knife', 'own'] loop facts := facts || jsonb_build_object(k, coalesce(p_facts->k = 'true'::jsonb, false)); end loop;
  return facts || jsonb_build_object('round', r.round, 'minute', r.minute, 's1', r.s1, 's2', r.s2, 'dice', floor(random() * 1000));
end $$;

create or replace function public.voetbal__talk_say(p_room uuid, p_round integer, p_talk jsonb) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; item jsonb; line jsonb; lines jsonb; talk jsonb := '[]'; nl text; en text;
begin
  select * into r from public.voetbal_rooms d where d.id = p_room;
  if r.id is null or r.status <> 'live' or r.round is distinct from p_round or jsonb_typeof(p_talk) is distinct from 'array' then return false; end if;
  for item in select value from jsonb_array_elements(p_talk) limit 12 loop
    continue when jsonb_typeof(item) <> 'object' or jsonb_typeof(item->'lines') is distinct from 'array'
      or coalesce(item->>'kind', '') not in ('maten', 'rivalen', 'sterven', 'moord', 'hoofd', 'knokploeg', 'hooligans', 'dokters', 'scheids', 'doelpunt');
    lines := '[]';
    for line in select value from jsonb_array_elements(item->'lines') limit 6 loop
      continue when jsonb_typeof(line) <> 'array';
      nl := nullif(btrim(left(regexp_replace(coalesce(line->>1, ''), '[[:cntrl:][:space:]<>]+', ' ', 'g'), 110)), '');
      en := nullif(btrim(left(regexp_replace(coalesce(line->>2, ''), '[[:cntrl:][:space:]<>]+', ' ', 'g'), 110)), '');
      continue when coalesce(nl, en) is null;
      lines := lines || jsonb_build_array(jsonb_build_array(case when line->>0 = '1' then 1 else 0 end, coalesce(nl, en), coalesce(en, nl)));
    end loop;
    if jsonb_array_length(lines) > 1 then talk := talk || jsonb_build_array(jsonb_build_object('kind', item->>'kind', 'lines', lines)); end if;
  end loop;
  if jsonb_array_length(talk) = 0 then return false; end if;
  perform realtime.send(jsonb_build_object('round', r.round, 'talk', talk), 'talk', 'voetbal:' || r.id, true);
  return true;
end $$;

/* Realtime ---------------------------------------------------------------------------------------- */
-- voetbal:<room> is the database speaking. voetbal:<room>:<round>:<seat> is one player
-- speaking, and nobody else: so nobody can play for somebody else.
create or replace function public.voetbal_may_join(p_topic text, p_send boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare part text[] := regexp_match(coalesce(p_topic, ''), '^voetbal:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?::(\d{1,6}):([1-8]))?$');
begin
  if part is null or (p_send and part[3] is null) then return false; end if;
  return exists (select 1 from public.voetbal_rooms d where d.id = part[1]::uuid and d.users @> array[auth.uid()]
    and (part[2] is null or d.round = part[2]::int) and (not p_send or d.users[part[3]::int] = auth.uid()));
end $$;
drop policy if exists "Football players listen" on realtime.messages;
create policy "Football players listen" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and public.voetbal_may_join((select realtime.topic()), false));
drop policy if exists "Football players send" on realtime.messages;
create policy "Football players send" on realtime.messages for insert to authenticated
  with check (extension = 'broadcast' and public.voetbal_may_join((select realtime.topic()), true));

/* Rights --------------------------------------------------------------------------------------------- */
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'voetbal\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    if f.proname not like 'voetbal\_\_%' then execute format('grant execute on function %s to authenticated', f.signature); end if;
  end loop;
end $$;
grant execute on function public.voetbal__gem_ask(uuid, uuid), public.voetbal__gem_say(uuid, text, jsonb),
  public.voetbal__talk_ask(uuid, uuid, jsonb), public.voetbal__talk_say(uuid, integer, jsonb) to service_role;

commit;
