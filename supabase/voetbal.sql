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
-- Who fell out of the match, or walked off by accident, and which seat was theirs: they may come back to it.
alter table public.voetbal_rooms add column if not exists known jsonb not null default '{}';
-- A match of the federation: which one, and how both teams look: [home, away, { comp, round }]. Then nobody
-- chooses clubs or rules, only people of those two clubs come in, and it is played once.
alter table public.voetbal_rooms add column if not exists fixture uuid;
alter table public.voetbal_rooms add column if not exists cards jsonb;
create index if not exists voetbal_rooms_fixture on public.voetbal_rooms (fixture) where fixture is not null;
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

/* Clubs --------------------------------------------------------------------------- */
-- A club has a name, a shirt and people. Everybody is in one club at a time. Any club can be
-- put on the pitch by anybody, also with only bots; points are for matches where one of its own people played.
create table if not exists public.voetbal_clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 22),
  short text not null check (short ~ '^[A-Z0-9]{3}$'),
  pattern text not null check (pattern in ('plain', 'stripes', 'hoops', 'panel', 'halves', 'sash', 'checks', 'sleeves')),
  c1 text not null check (c1 ~ '^#[0-9a-f]{6}$'), c2 text not null check (c2 ~ '^#[0-9a-f]{6}$'),
  -- Without this somebody needs the code to come in.
  is_open boolean not null default true,
  code text not null,
  owner uuid references public.profiles(id) on delete set null,
  called_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists voetbal_clubs_name on public.voetbal_clubs (lower(name));
create unique index if not exists voetbal_clubs_code on public.voetbal_clubs (code);
create index if not exists voetbal_clubs_owner on public.voetbal_clubs (owner);
create table if not exists public.voetbal_club_members (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  club_id uuid not null references public.voetbal_clubs(id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index if not exists voetbal_club_members_club on public.voetbal_club_members (club_id, joined_at);
alter table public.voetbal_clubs enable row level security;
alter table public.voetbal_club_members enable row level security;
revoke all on public.voetbal_clubs, public.voetbal_club_members from public, anon, authenticated;

-- Which clubs play, who may see the room besides people with the code, and who was sent away.
alter table public.voetbal_rooms add column if not exists club1 uuid references public.voetbal_clubs(id) on delete set null;
alter table public.voetbal_rooms add column if not exists club2 uuid references public.voetbal_clubs(id) on delete set null;
alter table public.voetbal_rooms add column if not exists for_club boolean not null default false;
alter table public.voetbal_rooms add column if not exists banned uuid[] not null default '{}';
-- The names on the shirts, 1 to 11. An empty one is for the people of the club, or a stranger.
alter table public.voetbal_clubs add column if not exists names text[] not null default '{}';
create index if not exists voetbal_rooms_club1 on public.voetbal_rooms (club1);
create index if not exists voetbal_rooms_club2 on public.voetbal_rooms (club2);
-- The names stay, also when a club is gone. real1 and real2: did somebody of that club play?
alter table public.voetbal_results add column if not exists club1 uuid, add column if not exists club2 uuid,
  add column if not exists name1 text, add column if not exists name2 text,
  add column if not exists real1 boolean not null default false, add column if not exists real2 boolean not null default false,
  add column if not exists spots smallint[];
create index if not exists voetbal_results_club1 on public.voetbal_results (club1) where club1 is not null;
create index if not exists voetbal_results_club2 on public.voetbal_results (club2) where club2 is not null;

alter table public.voetbal_rooms enable row level security;
alter table public.voetbal_results enable row level security;
revoke all on public.voetbal_rooms, public.voetbal_results from public, anon, authenticated;

-- Who is watching. A match that nobody watches is not sent anywhere.
create table if not exists public.voetbal_viewers (
  room uuid not null references public.voetbal_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  seen timestamptz not null default now(),
  primary key (room, user_id)
);
create index if not exists voetbal_viewers_user on public.voetbal_viewers (user_id);
alter table public.voetbal_viewers enable row level security;
revoke all on public.voetbal_viewers from public, anon, authenticated;

/* Small helpers ----------------------------------------------------------------- */
-- Whatever a browser sends, only known choices are kept.
create or replace function public.voetbal__rules(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'mode', case when p->>'mode' in ('match', 'pens', 'both') then p->>'mode' else 'both' end,
    'minutes', case when p->>'minutes' in ('2', '4', '6', '10') then (p->>'minutes')::int else 4 end,
    'ref', case when p->>'ref' in ('0', '1', '2') then (p->>'ref')::int else 1 end,
    'offside', coalesce(p->>'offside' <> 'false', true),
    -- Two times a quarter of an hour after a draw, before the penalties.
    'overtime', coalesce(p->>'overtime' = 'true', false),
    -- The van, the stands, the rules nobody asked for, and people who just drop.
    'bus', coalesce(p->>'bus' <> 'false', true), 'riot', coalesce(p->>'riot' <> 'false', true),
    'laws', coalesce(p->>'laws' <> 'false', true), 'fits', coalesce(p->>'fits' <> 'false', true), 'front', coalesce(p->>'front' <> 'false', true),
    'shade', coalesce(p->>'shade' <> 'false', true), 'drop', coalesce(p->>'drop' <> 'false', true),
    'brawl', coalesce(p->>'brawl' <> 'false', true), 'snap', coalesce(p->>'snap' <> 'false', true), 'streak', coalesce(p->>'streak' <> 'false', true),
    'guns', coalesce(p->>'guns' <> 'false', true), 'sky', coalesce(p->>'sky' <> 'false', true),
    'cartel', coalesce(p->>'cartel' <> 'false', true), 'asthma', coalesce(p->>'asthma' <> 'false', true), 'runs', coalesce(p->>'runs' <> 'false', true), 'nuke', coalesce(p->>'nuke' <> 'false', true), 'bomb', coalesce(p->>'bomb' <> 'false', true), 'drones', coalesce(p->>'drones' <> 'false', true), 'pack', coalesce(p->>'pack' <> 'false', true), 'data', coalesce(p->>'data' <> 'false', true), 'bees', coalesce(p->>'bees' <> 'false', true), 'stars', coalesce(p->>'stars' <> 'false', true), 'hang', coalesce(p->>'hang' <> 'false', true), 'booze', coalesce(p->>'booze' <> 'false', true),
    -- Dead for good unless somebody brings him round, the riot police, the wheel with the one red slice, a round in the pub.
    'forever', coalesce(p->>'forever' <> 'false', true), 'police', coalesce(p->>'police' <> 'false', true), 'sugar', coalesce(p->>'sugar' <> 'false', true), 'pub', coalesce(p->>'pub' <> 'false', true),
    -- On the football channel, also when the room is not open. Without this nobody finds a closed match.
    'tv', coalesce(p->>'tv' = 'true', false),
    -- Football without the circus: no weapons, no van, no odd rules.
    'plain', coalesce(p->>'plain' = 'true', false))
$$;

create or replace function public.voetbal__club_of(p_user uuid) returns uuid
language sql stable set search_path = '' as $$ select club_id from public.voetbal_club_members where user_id = p_user $$;
-- When an account is gone, the one who has been there longest owns the club.
create or replace function public.voetbal__club_owner(p_club uuid) returns uuid
language sql stable set search_path = '' as $$
  select coalesce(c.owner, (select m.user_id from public.voetbal_club_members m where m.club_id = c.id order by m.joined_at, m.user_id limit 1)) from public.voetbal_clubs c where c.id = p_club
$$;
-- How a club looks on the pitch. Its people lend their names to the bots, always in the same order.
create or replace function public.voetbal__club_card(p_club uuid, p_squad boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'short', c.short, 'pattern', c.pattern, 'c1', c.c1, 'c2', c.c2)
    || case when p_squad then jsonb_build_object('names', to_jsonb(c.names), 'squad', coalesce((select jsonb_agg(q.username order by q.joined_at, q.user_id)
      from (select p.username, m.joined_at, m.user_id from public.voetbal_club_members m join public.profiles p on p.id = m.user_id where m.club_id = c.id order by m.joined_at, m.user_id limit 10) q), '[]'::jsonb)) else '{}'::jsonb end
  from public.voetbal_clubs c where c.id = p_club
$$;
-- 'open': everybody sees the room. 'club': the club of the host. Anything else: only with the code.
create or replace function public.voetbal__see(inout r public.voetbal_rooms, p_see text)
language plpgsql stable set search_path = '' as $$
begin
  r.is_open := coalesce(p_see = 'open', false) and r.fixture is null;
  r.for_club := coalesce(p_see = 'club', false) and public.voetbal__club_of(r.host) is not null;
end $$;
-- Two different clubs that exist, or nobody in particular.
create or replace function public.voetbal__clubs(inout r public.voetbal_rooms, p_clubs uuid[])
language plpgsql stable set search_path = '' as $$
begin
  r.club1 := (select c.id from public.voetbal_clubs c where c.id = p_clubs[1]);
  r.club2 := (select c.id from public.voetbal_clubs c where c.id = p_clubs[2] and c.id is distinct from r.club1);
end $$;
-- Guessing codes is slowed down: ten a minute.
create or replace function public.voetbal__guess(p_user uuid) returns boolean
language plpgsql volatile set search_path = '' as $$
declare tries integer;
begin
  insert into public.duel_code_attempts as a (user_id, attempts) values (p_user, 1)
  on conflict (user_id) do update set
    attempts = case when a.window_started_at < now() - interval '1 minute' then 1 else a.attempts + 1 end,
    window_started_at = case when a.window_started_at < now() - interval '1 minute' then now() else a.window_started_at end
  returning attempts into tries;
  return tries <= 10;
end $$;

create or replace function public.voetbal__state(r public.voetbal_rooms) returns jsonb
language sql volatile set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'open', r.is_open, 'see', case when r.is_open then 'open' when r.for_club then 'club' else 'code' end,
    'clubs', case when r.cards is null then jsonb_build_array(public.voetbal__club_card(r.club1, true), public.voetbal__club_card(r.club2, true)) else jsonb_build_array(r.cards->0, r.cards->1) end, 'match', r.cards->2, 'status', r.status, 'host', r.host, 'rules', r.rules,
    'users', to_jsonb(r.users), 'again', to_jsonb(r.again), 'fill', to_jsonb(r.fill), 'spots', to_jsonb(r.spots), 'runner', r.runner, 'round', r.round, 'seed', r.seed,
    's1', r.s1, 's2', r.s2, 'p1', r.p1, 'p2', r.p2, 'minute', r.minute, 'winner', r.winner, 'log', r.log,
    'gem', case when 5 = any(r.fill) or 6 = any(r.fill) then r.gem - 'key' - 'at' end,
    'away', (select jsonb_agg(r.users[i] is not null and coalesce(r.seen[i], r.created_at) < now() - interval '9 seconds' order by i) from generate_series(1, 8) i),
    'now', public.duel__now())
$$;
create or replace function public.voetbal__viewers(p_room uuid) returns integer
language sql stable set search_path = '' as $$ select count(*)::int from public.voetbal_viewers v where v.room = p_room and v.seen > now() - interval '25 seconds' $$;
-- The code is only given to someone who asks as a member, never broadcast.
create or replace function public.voetbal__answer(r public.voetbal_rooms) returns jsonb
language sql volatile set search_path = '' as $$ select public.voetbal__state(r) || jsonb_build_object('code', r.code, 'viewers', public.voetbal__viewers(r.id)) $$;

create or replace function public.voetbal__save(r public.voetbal_rooms) returns void
language sql volatile set search_path = '' as $$
  update public.voetbal_rooms set code = r.code, is_open = r.is_open, for_club = r.for_club, club1 = r.club1, club2 = r.club2, banned = r.banned, status = r.status, host = r.host, rules = r.rules, users = r.users, seen = r.seen, again = r.again,
    fill = r.fill, spots = r.spots, runner = r.runner, known = r.known, round = r.round, seed = r.seed, s1 = r.s1, s2 = r.s2, p1 = r.p1, p2 = r.p2, minute = r.minute, winner = r.winner, log = r.log, gem = r.gem,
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

-- How long nobody has to be heard before a room is gone: a match waits for you much longer than a dressing room.
create or replace function public.voetbal__gone(r public.voetbal_rooms) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select max(s) from unnest(r.seen) s), r.created_at) < now() - case when r.status = 'live' then interval '40 minutes' else interval '3 minutes' end
$$;

-- Somebody goes. The host's chair and the match itself pass to who is still there.
create or replace function public.voetbal__drop(inout r public.voetbal_rooms, p_seat integer)
language plpgsql volatile set search_path = '' as $$
declare gone uuid := r.users[p_seat]; next integer;
begin
  if (select count(*) from jsonb_object_keys(r.known)) > 40 then r.known := '{}'; end if;
  r.known := r.known || jsonb_build_object(gone::text, p_seat);
  r.users[p_seat] := null; r.seen[p_seat] := null; r.again[p_seat] := false;
  select i into next from generate_series(1, 8) i where r.users[i] is not null order by r.seen[i] < now() - interval '7 seconds', i limit 1;
  if next is null then
    -- Nobody left: the sweep clears it away.
    if r.status = 'live' then r.status := 'done'; r.ended_at := now(); end if;
    r.is_open := false; r.for_club := false;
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
  update public.voetbal_rooms set known = known - p_user::text where known ? p_user::text and id is distinct from p_keep;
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
drop function if exists public.voetbal_open(jsonb, smallint[], boolean);
create or replace function public.voetbal_open(p_rules jsonb, p_fill smallint[], p_open boolean, p_clubs uuid[] default null, p_see text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.voetbal_rooms;
begin
  delete from public.voetbal_rooms d where public.voetbal__gone(d);
  delete from public.voetbal_results where ended_at < now() - interval '180 days';
  perform public.voetbal__leave_others(me);
  for attempt in 1..8 loop
    begin
      insert into public.voetbal_rooms (code, host, rules, fill, is_open, users, seen)
        values (public.party__code(), me, public.voetbal__rules(p_rules),
          array[greatest(1, least(6, coalesce(p_fill[1], 2))), greatest(1, least(6, coalesce(p_fill[2], 2)))]::smallint[], coalesce(p_open, false),
          array[me, null, null, null, null, null, null, null]::uuid[], array[now(), null, null, null, null, null, null, null]::timestamptz[]) returning * into r;
      r := public.voetbal__clubs(r, p_clubs); r := public.voetbal__see(r, coalesce(p_see, case when p_open then 'open' end));
      perform public.voetbal__save(r);
      return public.voetbal__answer(r);
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

-- Coming in is also possible while the match is being played: you take over a bot.
drop function if exists public.voetbal_join(text, uuid);
create or replace function public.voetbal_join(p_code text default null, p_room uuid default null, p_team integer default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); club uuid := public.voetbal__club_of(public.duel__me()); r public.voetbal_rooms; seat integer; side integer;
begin
  if p_room is null then
    if not public.voetbal__guess(me) then return jsonb_build_object('error', 'too_many'); end if;
    select * into r from public.voetbal_rooms d where d.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  else
    select * into r from public.voetbal_rooms d where d.id = p_room
      and (d.is_open or d.users @> array[me] or d.known ? me::text or (d.for_club and club = public.voetbal__club_of(d.host))) for update;
  end if;
  if r.id is null or public.voetbal__gone(r) then return jsonb_build_object('error', 'not_found'); end if;
  seat := public.voetbal__seat(r, me);
  if seat is null and r.fixture is not null and (club is null or club not in (coalesce(r.club1, r.fixture), coalesce(r.club2, r.fixture))) then return jsonb_build_object('error', 'not_your_match'); end if;
  if seat is null then
    -- Sent away is only undone by the host, who can give out the new code.
    if p_room is not null and me = any(r.banned) then return jsonb_build_object('error', 'removed'); end if;
    -- The team somebody asks for, or that of your own club. Otherwise the one with the fewest
    -- people; friends usually want to play each other.
    -- Whoever was in it before gets that team back, and that seat when it is still free.
    side := case when r.fixture is not null then case when club = r.club1 then 1 else 2 end when p_team in (1, 2) then p_team when r.known ? me::text then ((r.known->>me::text)::int - 1) / 4 + 1 when club = r.club1 then 1 when club = r.club2 then 2 when r.for_club and not r.is_open then (public.voetbal__seat(r, r.host) - 1) / 4 + 1 end;
    select i into seat from generate_series(1, 8) i where r.users[i] is null and (r.fixture is null or (i - 1) / 4 + 1 = side)
      order by (i - 1) / 4 + 1 is distinct from side, (select count(u) from unnest(r.users[(i - 1) / 4 * 4 + 1:(i - 1) / 4 * 4 + 4]) u), i desc limit 1;
    if seat is null then return jsonb_build_object('error', 'full'); end if;
    select ((seat - 1) / 4) * 4 + min(k) into seat from generate_series(1, 4) k where r.users[((seat - 1) / 4) * 4 + k] is null;
    if (r.known->>me::text)::int between ((seat - 1) / 4) * 4 + 1 and ((seat - 1) / 4) * 4 + 4 and r.users[(r.known->>me::text)::int] is null then seat := (r.known->>me::text)::int; end if;
    r.known := r.known - me::text;
    perform public.voetbal__leave_others(me, r.id);
    r.users[seat] := me; r.again[seat] := false; r.banned := array_remove(r.banned, me); r.spots[seat] := public.voetbal__place(r, seat, r.spots[seat]);
  end if;
  r.seen[seat] := now();
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

-- To the other team, or back. Also while the match is being played.
create or replace function public.voetbal_side(p_room uuid, p_team integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; seat integer; target integer;
begin
  r := public.voetbal__mine(p_room); seat := public.voetbal__seat(r, public.duel__me());
  if r.status in ('lobby', 'live') and r.fixture is null and p_team in (1, 2) and (seat - 1) / 4 + 1 <> p_team then
    select min(i) into target from generate_series(p_team * 4 - 3, p_team * 4) i where r.users[i] is null;
    if target is not null then r.spots[target] := public.voetbal__place(r, target, r.spots[seat]); r.users[target] := r.users[seat]; r.seen[target] := now(); r.users[seat] := null; r.seen[seat] := null; r.again[target] := false;
      if r.runner = seat then r.runner := target; end if; end if;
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
  if p_seat between 1 and 8 and r.users[p_seat] is not null and r.users[p_seat] <> r.host then
    r.banned := (array_append(r.banned, r.users[p_seat]))[greatest(1, cardinality(r.banned) - 48):];
    r := public.voetbal__drop(r, p_seat); r.known := r.known - r.banned[cardinality(r.banned)]::text;
    r.code := public.party__code();
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

drop function if exists public.voetbal_setup(uuid, jsonb, smallint[], boolean);
create or replace function public.voetbal_setup(p_room uuid, p_rules jsonb, p_fill smallint[], p_open boolean, p_clubs uuid[] default null, p_see text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms;
begin
  r := public.voetbal__hosted(p_room);
  if r.status = 'lobby' and r.fixture is null then
    r.rules := public.voetbal__rules(p_rules);
    r.fill := array[greatest(1, least(6, coalesce(p_fill[1], 2))), greatest(1, least(6, coalesce(p_fill[2], 2)))]::smallint[];
    r := public.voetbal__clubs(r, p_clubs); r := public.voetbal__see(r, coalesce(p_see, case when p_open then 'open' end));
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

-- Who may come in can change at any moment, also during the match.
create or replace function public.voetbal_see(p_room uuid, p_see text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms;
begin
  r := public.voetbal__see(public.voetbal__hosted(p_room), p_see);
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

-- Tell your club that there is a match to join. Once every three minutes, and they can see the room.
create or replace function public.voetbal_call(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; me uuid := public.duel__me(); club uuid; title text; caller text;
begin
  r := public.voetbal__hosted(p_room); club := public.voetbal__club_of(me);
  if club is null then return public.voetbal__answer(r) || jsonb_build_object('error', 'no_club'); end if;
  update public.voetbal_clubs set called_at = now() where id = club and coalesce(called_at, '-infinity') < now() - interval '3 minutes' returning name into title;
  if title is null then return public.voetbal__answer(r) || jsonb_build_object('error', 'wait'); end if;
  if not r.is_open then r := public.voetbal__see(r, 'club'); end if;
  select username into caller from public.profiles where id = me;
  insert into public.notifications (user_id, kind, title, message)
    select m.user_id, 'social', 'Wedstrijd van ' || title, coalesce(caller, 'Iemand') || ' speelt nu voetbal en roept de club op. Ga naar Games om mee te doen.'
    from public.voetbal_club_members m where m.club_id = club and not m.user_id = any(array_remove(r.users, null));
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

create or replace function public.voetbal_start(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms;
begin
  r := public.voetbal__hosted(p_room);
  if r.status = 'lobby' and r.fixture is not null and not public.voetbal__fixture_begin(r) then return public.voetbal__answer(r) || jsonb_build_object('error', 'too_late'); end if;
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
  if r.status <> 'live' then r.known := r.known - me::text; end if;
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
    insert into public.voetbal_results (room, round, users, fill, mode, s1, s2, p1, p2, winner, log, spots, club1, club2, name1, name2, real1, real2)
      values (r.id, r.round, r.users, r.fill, r.rules->>'mode', a, b, c, d, r.winner, moments, r.spots, r.club1, r.club2,
        coalesce(r.cards->0->>'name', (select name from public.voetbal_clubs where id = r.club1)), coalesce(r.cards->1->>'name', (select name from public.voetbal_clubs where id = r.club2)),
        exists (select 1 from public.voetbal_club_members m where m.club_id = r.club1 and m.user_id = any(r.users[1:4])),
        exists (select 1 from public.voetbal_club_members m where m.club_id = r.club2 and m.user_id = any(r.users[5:8]))) on conflict (room, round) do nothing;
    if r.fixture is not null then perform public.voetbal__fixture_done(r); end if;
  end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

create or replace function public.voetbal_again(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; everyone boolean;
begin
  r := public.voetbal__mine(p_room);
  if r.status = 'done' and r.fixture is null then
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
  if r.status = 'done' and r.fixture is null then r.status := 'lobby'; r.again := array_fill(false, array[8]); end if;
  perform public.voetbal__save(r);
  return public.voetbal__tell(r);
end $$;

-- For the Games page: open rooms, your own room and your last matches.
create or replace function public.voetbal_board() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'resume', (select d.id from public.voetbal_rooms d cross join (select public.duel__me() as id) me where (d.users @> array[me.id] or (d.known ? me.id::text and array_position(d.users, null) is not null and not me.id = any(d.banned)))
      and d.status in ('lobby', 'live') and not public.voetbal__gone(d) order by d.users @> array[me.id] desc, d.created_at desc limit 1),
    'rooms', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select d.id, p.username, p.avatar_url, p.avatar_position, d.status, d.rules->>'mode' as mode, coalesce(d.rules->>'plain' = 'true', false) as plain, d.minute, d.s1, d.s2, not d.is_open as for_club,
        (select count(u) from unnest(d.users) u) as people, (select count(u) from unnest(d.users[1:4]) u) as people1, (select count(u) from unnest(d.users[5:8]) u) as people2,
        public.voetbal__club_card(d.club1, false) as club1, public.voetbal__club_card(d.club2, false) as club2
      from public.voetbal_rooms d join public.profiles p on p.id = d.host cross join (select public.duel__me() as id, public.voetbal__club_of(public.duel__me()) as club) me
      where (d.is_open or (d.for_club and me.club = public.voetbal__club_of(d.host))) and d.status in ('lobby', 'live') and not d.users @> array[me.id] and not me.id = any(d.banned)
        and (select max(s) from unnest(d.seen) s) > now() - interval '30 seconds'
        and (select count(u) from unnest(d.users) u) < 8 order by d.is_open, d.created_at desc limit 12) x), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select h.id, h.ended_at, h.mode, mine.team, h.s1, h.s2, h.p1, h.p2, h.winner, case mine.team when 1 then h.name2 else h.name1 end as foe_club,
        (select jsonb_agg(p.username) from generate_series(1, 8) i join public.profiles p on p.id = h.users[i] where (i - 1) / 4 + 1 <> mine.team) as foes, h.fill[3 - mine.team] as foe_fill
      from public.voetbal_results h cross join lateral (select (array_position(h.users, public.duel__me()) - 1) / 4 + 1 as team) mine
      where h.users @> array[public.duel__me()] order by h.ended_at desc limit 5) x), '[]'::jsonb))
$$;

/* Clubs: what a browser may call ----------------------------------------------------------- */
-- Results of the last half year. Winning against people 3 points, against the computer 1, a draw
-- against people 1. A shoot-out alone does not count, and neither does a match only bots played for you.
create or replace function public.voetbal__club_table() returns table (club uuid, played bigint, won bigint, drawn bigint, lost bigint, scored bigint, against bigint, points bigint)
language sql stable set search_path = '' as $$
  select q.club, count(*), count(*) filter (where q.mine = q.winner), count(*) filter (where q.winner = 0), count(*) filter (where q.winner = 3 - q.mine), sum(q.f), sum(q.a),
    coalesce(sum(case when q.mine = q.winner then case when q.people then 3 else 1 end when q.winner = 0 and q.people then 1 else 0 end), 0)
  from (
    select h.club1 as club, 1 as mine, h.winner::int, h.s1 as f, h.s2 as a, (select count(u) from unnest(h.users[5:8]) u) > 0 as people from public.voetbal_results h where h.real1 and h.mode <> 'pens'
    union all
    select h.club2, 2, h.winner::int, h.s2, h.s1, (select count(u) from unnest(h.users[1:4]) u) > 0 from public.voetbal_results h where h.real2 and h.mode <> 'pens') q
  group by q.club
$$;
create or replace function public.voetbal_clubs() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select public.duel__me() as id, public.voetbal__club_of(public.duel__me()) as club)
  select jsonb_build_object('boss', public.archive_is_admin(),
    'mine', (select public.voetbal__club_card(c.id, false) || jsonb_build_object('names', to_jsonb(c.names)) || jsonb_build_object('open', c.is_open, 'code', c.code, 'owner', public.voetbal__club_owner(c.id),
        'members', (select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar_url', p.avatar_url, 'avatar_position', p.avatar_position) order by m.joined_at, m.user_id)
          from public.voetbal_club_members m join public.profiles p on p.id = m.user_id where m.club_id = c.id),
        'last', coalesce((select jsonb_agg(to_jsonb(x)) from (
          select h.id, h.ended_at, case when h.club1 = c.id then 1 else 2 end as team, h.s1, h.s2, h.p1, h.p2, h.winner, case when h.club1 = c.id then h.name2 else h.name1 end as foe_club
          from public.voetbal_results h where (h.club1 = c.id and h.real1) or (h.club2 = c.id and h.real2) order by h.ended_at desc limit 5) x), '[]'::jsonb))
      from public.voetbal_clubs c, me where c.id = me.club),
    'list', coalesce((select jsonb_agg(to_jsonb(x) order by x.points desc, x.scored - x.against desc, x.people desc, x.name) from (
      select c.id, c.name, c.short, c.pattern, c.c1, c.c2, c.is_open as open, (select count(*) from public.voetbal_club_members m where m.club_id = c.id) as people,
        coalesce(t.played, 0) as played, coalesce(t.won, 0) as won, coalesce(t.drawn, 0) as drawn, coalesce(t.lost, 0) as lost, coalesce(t.scored, 0) as scored, coalesce(t.against, 0) as against, coalesce(t.points, 0) as points
      from public.voetbal_clubs c left join public.voetbal__club_table() t on t.club = c.id
      order by points desc, people desc, c.created_at limit 100) x), '[]'::jsonb))
$$;

-- A new club, or another name or shirt. Only the owner changes something, or an admin.
create or replace function public.voetbal__clean(p text, p_most integer) returns text
language sql immutable set search_path = '' as $$
  select btrim(left(regexp_replace(regexp_replace(coalesce(p, ''), '[[:cntrl:]<>\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]', '', 'g'), '\s+', ' ', 'g'), p_most))
$$;
create or replace function public.voetbal_club_save(p jsonb, p_club uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); title text; letters text; made uuid; which text; squad text[];
begin
  title := public.voetbal__clean(p->>'name', 40);
  select array_agg(public.voetbal__clean(p->'names'->>i, 16) order by i) into squad from generate_series(0, 10) i where jsonb_typeof(p->'names') = 'array';
  letters := upper(coalesce(p->>'short', ''));
  if char_length(title) not between 3 and 22 or title !~ '[[:alnum:]]' then return jsonb_build_object('error', 'name'); end if;
  if letters !~ '^[A-Z0-9]{3}$' then return jsonb_build_object('error', 'short'); end if;
  if lower(title) in ('archief fc', 'sporting noord', 'gem', 'het archief') then return jsonb_build_object('error', 'taken'); end if;
  if coalesce(p->>'pattern', '') not in ('plain', 'stripes', 'hoops', 'panel', 'halves', 'sash', 'checks', 'sleeves')
    or coalesce(p->>'c1', '') !~ '^#[0-9a-f]{6}$' or coalesce(p->>'c2', '') !~ '^#[0-9a-f]{6}$' then return jsonb_build_object('error', 'shirt'); end if;
  if p_club is not null then
    if not exists (select 1 from public.voetbal_clubs where id = p_club) then return jsonb_build_object('error', 'not_found'); end if;
    if public.voetbal__club_owner(p_club) is distinct from me and not public.archive_is_admin() then raise exception 'not_the_owner' using errcode = '42501'; end if;
  elsif public.voetbal__club_of(me) is not null then return jsonb_build_object('error', 'in_club'); end if;
  for attempt in 1..8 loop
    begin
      if p_club is null then
        insert into public.voetbal_clubs (name, short, pattern, c1, c2, is_open, names, code, owner)
          values (title, letters, p->>'pattern', p->>'c1', p->>'c2', coalesce(p->>'open' <> 'false', true), coalesce(squad, '{}'), public.party__code(), me) returning id into made;
        insert into public.voetbal_club_members (user_id, club_id) values (me, made);
      else
        update public.voetbal_clubs set name = title, short = letters, pattern = p->>'pattern', c1 = p->>'c1', c2 = p->>'c2', is_open = coalesce(p->>'open' <> 'false', true), names = coalesce(squad, names) where id = p_club;
      end if;
      return public.voetbal_clubs();
    exception when unique_violation then
      get stacked diagnostics which = constraint_name;
      if which = 'voetbal_clubs_name' then return jsonb_build_object('error', 'taken'); end if;
      if which <> 'voetbal_clubs_code' then return jsonb_build_object('error', 'in_club'); end if;
    end;
  end loop;
  raise exception 'try_again';
end $$;

create or replace function public.voetbal_club_join(p_club uuid default null, p_code text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); c public.voetbal_clubs;
begin
  if p_club is null then
    if not public.voetbal__guess(me) then return jsonb_build_object('error', 'too_many'); end if;
    select * into c from public.voetbal_clubs where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  else
    select * into c from public.voetbal_clubs where id = p_club for update;
    if c.id is not null and not c.is_open then return jsonb_build_object('error', 'closed'); end if;
  end if;
  if c.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if public.voetbal__club_of(me) is not null then return jsonb_build_object('error', 'in_club'); end if;
  if (select count(*) from public.voetbal_club_members where club_id = c.id) >= 50 then return jsonb_build_object('error', 'full'); end if;
  insert into public.voetbal_club_members (user_id, club_id) values (me, c.id) on conflict (user_id) do nothing;
  return public.voetbal_clubs();
end $$;

-- Somebody goes: by himself, or sent away by the owner, who then also gets a new code. The last one closes the door.
create or replace function public.voetbal_club_leave(p_user uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); target uuid := coalesce(p_user, public.duel__me()); club uuid; boss uuid; next uuid;
begin
  club := public.voetbal__club_of(target);
  if club is null then return public.voetbal_clubs(); end if;
  perform 1 from public.voetbal_clubs where id = club for update;
  boss := public.voetbal__club_owner(club);
  if target <> me and boss is distinct from me and not public.archive_is_admin() then raise exception 'not_the_owner' using errcode = '42501'; end if;
  delete from public.voetbal_club_members where user_id = target and club_id = club;
  select user_id into next from public.voetbal_club_members where club_id = club order by joined_at, user_id limit 1;
  if next is null then delete from public.voetbal_clubs where id = club;
  else
    update public.voetbal_clubs set owner = case when boss = target then next else boss end where id = club;
    if target <> me then update public.voetbal_clubs set code = public.party__code() where id = club; end if;
  end if;
  return public.voetbal_clubs();
end $$;

create or replace function public.voetbal_club_owner(p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); club uuid := public.voetbal__club_of(public.duel__me());
begin
  if club is null or public.voetbal__club_owner(club) is distinct from me then raise exception 'not_the_owner' using errcode = '42501'; end if;
  if public.voetbal__club_of(p_user) = club then update public.voetbal_clubs set owner = p_user where id = club; end if;
  return public.voetbal_clubs();
end $$;

create or replace function public.voetbal_club_remove(p_club uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if public.voetbal__club_owner(p_club) is distinct from public.duel__me() and not public.archive_is_admin() then raise exception 'not_the_owner' using errcode = '42501'; end if;
  delete from public.voetbal_clubs where id = p_club;
  return public.voetbal_clubs();
end $$;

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

/* The football channel ------------------------------------------------------------------------------ */
-- A match can be watched when anybody could find it anyway, or when the host put it on the channel.
create or replace function public.voetbal__watchable(r public.voetbal_rooms, p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select r.status = 'live' and p_user is not null and not p_user = any(r.banned) and not r.users @> array[p_user]
    and (r.is_open or coalesce(r.rules->>'tv' = 'true', false) or (r.for_club and public.voetbal__club_of(p_user) = public.voetbal__club_of(r.host)))
$$;
create or replace function public.voetbal_channel() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select d.id, d.minute, d.s1, d.s2, d.p1, d.p2, coalesce(d.rules->>'plain' = 'true', false) as plain, public.voetbal__viewers(d.id) as viewers,
      coalesce(d.cards->0, public.voetbal__club_card(d.club1, false)) as club1, coalesce(d.cards->1, public.voetbal__club_card(d.club2, false)) as club2,
      (select jsonb_agg(p.username order by i) from generate_series(1, 8) i join public.profiles p on p.id = d.users[i]) as players
    from public.voetbal_rooms d cross join (select public.duel__me() as id) me
    where public.voetbal__watchable(d, me.id) and (select max(s) from unnest(d.seen) s) > now() - interval '30 seconds'
    order by viewers desc, d.started_at desc limit 12) x
$$;
-- Called every few seconds by whoever watches. Twelve at a time, because everything is sent to each of them.
create or replace function public.voetbal_watch(p_room uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.voetbal_rooms;
begin
  select * into r from public.voetbal_rooms d where d.id = p_room;
  if r.id is null or not (public.voetbal__watchable(r, me) or (r.status = 'done' and exists (select 1 from public.voetbal_viewers v where v.room = r.id and v.user_id = me))) then
    delete from public.voetbal_viewers where room = p_room and user_id = me;
    return jsonb_build_object('error', 'not_found');
  end if;
  delete from public.voetbal_viewers where (user_id = me and room <> p_room) or (room = p_room and user_id <> me and seen < now() - interval '1 minute');
  if not exists (select 1 from public.voetbal_viewers v where v.room = p_room and v.user_id = me) and public.voetbal__viewers(p_room) >= 12 then return jsonb_build_object('error', 'full'); end if;
  insert into public.voetbal_viewers (room, user_id) values (p_room, me) on conflict (room, user_id) do update set seen = now();
  return public.voetbal__state(r) || jsonb_build_object('viewers', public.voetbal__viewers(p_room), 'people', (select jsonb_agg((select p.username from public.profiles p where p.id = r.users[i]) order by i) from generate_series(1, 8) i));
end $$;
create or replace function public.voetbal_unwatch() returns void
language sql volatile security definer set search_path = '' as $$ delete from public.voetbal_viewers where user_id = public.duel__me() $$;

/* Realtime ---------------------------------------------------------------------------------------- */
-- voetbal:<room> is the database speaking. voetbal:<room>:<round>:<seat> is one player
-- speaking, and nobody else: so nobody can play for somebody else. voetbal:<room>:<round>:tv is the match
-- for who watches it, sent by the one who runs it.
create or replace function public.voetbal_may_join(p_topic text, p_send boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare part text[] := regexp_match(coalesce(p_topic, ''), '^voetbal:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?::(\d{1,6}):([1-8]|tv))?$');
begin
  if part is null or (p_send and part[3] is null) then return false; end if;
  if part[3] = 'tv' then
    return exists (select 1 from public.voetbal_rooms d where d.id = part[1]::uuid and d.round = part[2]::int and (d.users[d.runner] = auth.uid() or (not p_send and public.voetbal__watchable(d, auth.uid())
      and exists (select 1 from public.voetbal_viewers v where v.room = d.id and v.user_id = auth.uid() and v.seen > now() - interval '1 minute'))));
  end if;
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
