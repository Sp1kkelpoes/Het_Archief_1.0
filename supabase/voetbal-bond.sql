-- Het Archief: the federation. Two divisions, a cup, play-offs and a new decree every day. Run after
-- voetbal-huis.sql; safe to run again. The format is that of Dutch professional football (2025/26):
--   top division: 18 clubs, 34 rounds, the last two go down, number 16 plays for its life;
--   second division: 20 clubs, 38 rounds in four periods, the first two go up, six play off;
--   cup: one match, extra time, penalties.
-- Order in a table: points, goal difference, goals scored, results against each other, fewest cards.
-- One round is played every day. What nobody plays the computer decides when the day is over. There is no
-- clock job: whoever opens the page first brings everything up to date (voetbal__bond_tick).
begin;

create table if not exists public.voetbal_seasons (
  id uuid primary key default gen_random_uuid(),
  nr integer generated always as identity,
  starts date not null,
  -- The last day that was prepared: its decree is known and everything before it has been played.
  opened integer not null default 0,
  over boolean not null default false,
  -- Who won what, by the name they had then: { ere, kkd, beker, periods, up, down }.
  honours jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table if not exists public.voetbal_bond_clubs (
  id uuid primary key default gen_random_uuid(),
  season uuid not null references public.voetbal_seasons(id) on delete cascade,
  nr smallint not null, division smallint not null check (division in (1, 2)),
  name text not null, short text not null, pattern text not null, c1 text not null, c2 text not null,
  strength smallint not null,
  -- The second team of another club: never goes up and wins no period.
  reserve boolean not null default false,
  -- A club of the site that took this place. Without it the computer owns it.
  club_id uuid references public.voetbal_clubs(id) on delete set null,
  unique (season, nr)
);
create unique index if not exists voetbal_bond_clubs_once on public.voetbal_bond_clubs (season, club_id) where club_id is not null;
create index if not exists voetbal_bond_clubs_club on public.voetbal_bond_clubs (club_id) where club_id is not null;
create table if not exists public.voetbal_fixtures (
  id uuid primary key default gen_random_uuid(),
  season uuid not null references public.voetbal_seasons(id) on delete cascade,
  comp text not null check (comp in ('ere', 'kkd', 'beker', 'po')),
  round smallint not null, day smallint not null, spot smallint not null,
  home uuid not null references public.voetbal_bond_clubs(id) on delete cascade,
  away uuid not null references public.voetbal_bond_clubs(id) on delete cascade,
  s1 smallint, s2 smallint, p1 smallint not null default 0, p2 smallint not null default 0,
  y1 smallint not null default 0, y2 smallint not null default 0, r1 smallint not null default 0, r2 smallint not null default 0,
  status text not null default 'open' check (status in ('open', 'live', 'done')),
  -- by_people: played on the pitch. walked: which side walked off and lost 0-3.
  by_people boolean not null default false, walked smallint, started_by smallint,
  room uuid,
  unique (season, comp, round, spot)
);
create index if not exists voetbal_fixtures_day on public.voetbal_fixtures (season, day);
create index if not exists voetbal_fixtures_home on public.voetbal_fixtures (home);
create index if not exists voetbal_fixtures_away on public.voetbal_fixtures (away);
-- What the federation thought of today. decree and reason are numbers; the page has the words.
create table if not exists public.voetbal_bond_days (
  season uuid not null references public.voetbal_seasons(id) on delete cascade,
  day integer not null,
  decree smallint not null,
  victim uuid references public.voetbal_bond_clubs(id) on delete cascade, points smallint not null default 0, reason smallint not null default 0,
  primary key (season, day)
);
create index if not exists voetbal_bond_days_victim on public.voetbal_bond_days (victim) where victim is not null;
alter table public.voetbal_seasons enable row level security;
alter table public.voetbal_bond_clubs enable row level security;
alter table public.voetbal_fixtures enable row level security;
alter table public.voetbal_bond_days enable row level security;
revoke all on public.voetbal_seasons, public.voetbal_bond_clubs, public.voetbal_fixtures, public.voetbal_bond_days from public, anon, authenticated;

/* Small helpers ------------------------------------------------------------------------------------- */
-- The calendar: league rounds on day 1 to 38, the cup every week, play-offs at the end, one day of rest.
create or replace function public.voetbal__cup_day(p_round integer) returns integer
language sql immutable set search_path = '' as $$ select (array[5, 12, 19, 26, 33, 40])[p_round] $$;
create or replace function public.voetbal__po_day(p_round integer) returns integer
language sql immutable set search_path = '' as $$ select (array[39, 41, 42, 43])[p_round] $$;
create or replace function public.voetbal__bond_day(s public.voetbal_seasons) returns integer
language sql stable set search_path = '' as $$ select greatest(1, (now() at time zone 'Europe/Amsterdam')::date - s.starts + 1) $$;
create or replace function public.voetbal__poisson(p_mean double precision) returns integer
language plpgsql volatile set search_path = '' as $$
declare edge double precision := exp(-least(p_mean, 8)); p double precision := 1; k integer := -1;
begin loop k := k + 1; p := p * random(); exit when p <= edge or k >= 12; end loop; return k; end $$;
-- What a decree does to the rules of that day. Most of them do nothing at all.
create or replace function public.voetbal__decree(p_nr integer) returns jsonb
language sql immutable set search_path = '' as $$
  select (array['{"offside": false}', '{"ref": 2}', '{"ref": 0}', '{"guns": false, "sky": false}', '{"plain": true}', '{"minutes": 2}', '{"minutes": 6}', '{"nuke": false, "bomb": false}', '{"bus": false}', '{}', '{}', '{}', '{}', '{}', '{}', '{}']::jsonb[])[p_nr]
$$;
-- How a club of the federation looks: the club of the site when there is one, otherwise its own shirt.
create or replace function public.voetbal__bond_card(p_club uuid, p_squad boolean) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(public.voetbal__club_card(b.club_id, p_squad), jsonb_build_object('id', null, 'name', b.name, 'short', b.short, 'pattern', b.pattern, 'c1', b.c1, 'c2', b.c2)) from public.voetbal_bond_clubs b where b.id = p_club
$$;
create or replace function public.voetbal__bond_name(p_club uuid) returns text
language sql stable set search_path = '' as $$ select coalesce(c.name, b.name) from public.voetbal_bond_clubs b left join public.voetbal_clubs c on c.id = b.club_id where b.id = p_club $$;
create or replace function public.voetbal__winner(f public.voetbal_fixtures) returns uuid
language sql immutable set search_path = '' as $$ select case when f.s1 * 100 + f.p1 > f.s2 * 100 + f.p2 then f.home else f.away end $$;

-- The table over some rounds. A deduction only counts in the table over all of them.
create or replace function public.voetbal__bond_table(p_season uuid, p_division integer, p_from integer default 1, p_to integer default 38)
returns table (club uuid, played integer, won integer, drawn integer, lost integer, scored integer, against integer, points integer, cards integer, taken integer, pos integer)
language sql stable set search_path = '' as $$
  with g as (
    select x.* from public.voetbal_fixtures f cross join lateral (values
      (f.home, f.away, f.s1::int, f.s2::int, f.y1 + 3 * f.r1), (f.away, f.home, f.s2::int, f.s1::int, f.y2 + 3 * f.r2)) x(club, foe, f, a, cards)
    where f.season = p_season and f.comp = (array['ere', 'kkd'])[p_division] and f.status = 'done' and f.round between p_from and p_to
  ), t as (
    select b.id as club, coalesce(c.name, b.name) as name, count(g.club)::int as played, (count(*) filter (where g.f > g.a))::int as won, (count(*) filter (where g.f = g.a))::int as drawn, (count(*) filter (where g.f < g.a))::int as lost,
      coalesce(sum(g.f), 0)::int as scored, coalesce(sum(g.a), 0)::int as against, coalesce(sum(g.cards), 0)::int as cards,
      case when p_from = 1 and p_to >= 34 then coalesce((select sum(d.points) from public.voetbal_bond_days d where d.victim = b.id), 0)::int else 0 end as taken
    from public.voetbal_bond_clubs b left join public.voetbal_clubs c on c.id = b.club_id left join g on g.club = b.id where b.season = p_season and b.division = p_division group by b.id, c.name, b.name
  ), q as (select t.*, t.won * 3 + t.drawn - t.taken as points from t)
  select q.club, q.played, q.won, q.drawn, q.lost, q.scored, q.against, q.points, q.cards, q.taken, (row_number() over (order by q.points desc, q.scored - q.against desc, q.scored desc,
    (select coalesce(sum(case when g.f > g.a then 3 when g.f = g.a then 1 else 0 end), 0) from g join q o on o.club = g.foe and o.points = q.points and o.scored = q.scored and o.against = q.against where g.club = q.club) desc, q.cards, q.name, q.club))::int
  from q
$$;
-- The four periods of the second division, each with the best club that has not won one yet.
create or replace function public.voetbal__periods(p_season uuid) returns uuid[]
language plpgsql stable set search_path = '' as $$
declare found uuid[] := '{}'; best uuid; bounds integer[] := array[0, 10, 20, 29, 38];
begin
  for k in 1..4 loop
    exit when exists (select 1 from public.voetbal_fixtures f where f.season = p_season and f.comp = 'kkd' and f.round between bounds[k] + 1 and bounds[k + 1] and f.status <> 'done');
    select t.club into best from public.voetbal__bond_table(p_season, 2, bounds[k] + 1, bounds[k + 1]) t join public.voetbal_bond_clubs b on b.id = t.club where not b.reserve and not t.club = any(found) order by t.pos limit 1;
    found := found || best;
  end loop;
  return found;
end $$;
-- The first two go straight up. Then the winners of a period and whoever is highest, six together, best first.
create or replace function public.voetbal__promoted(p_season uuid) returns uuid[]
language sql stable set search_path = '' as $$ select array_agg(q.club order by q.pos) from (select t.club, t.pos from public.voetbal__bond_table(p_season, 2) t join public.voetbal_bond_clubs b on b.id = t.club where not b.reserve order by t.pos limit 2) q $$;
create or replace function public.voetbal__six(p_season uuid) returns uuid[]
language sql stable set search_path = '' as $$
  with up as (select public.voetbal__promoted(p_season) as x, public.voetbal__periods(p_season) as w), t as (select t.club, t.pos from public.voetbal__bond_table(p_season, 2) t join public.voetbal_bond_clubs b on b.id = t.club, up where not b.reserve and not t.club = any(up.x)),
  six as (select t.club, t.pos from t, up order by t.club = any(up.w) desc, t.pos limit 6)
  select array_agg(six.club order by six.pos) from six
$$;

/* A season ------------------------------------------------------------------------------------------------ */
-- Everybody against everybody, twice, in random order: the first club stays, the others turn round it.
create or replace function public.voetbal__bond_league(p_season uuid, p_division integer) returns void
language plpgsql volatile set search_path = '' as $$
declare t uuid[] := (select array_agg(b.id order by random()) from public.voetbal_bond_clubs b where b.season = p_season and b.division = p_division); n integer := cardinality(t); a uuid; b uuid; turn boolean;
begin
  for r in 1..n - 1 loop
    for i in 1..n / 2 loop
      a := t[i]; b := t[n + 1 - i]; turn := case when i = 1 then r % 2 = 0 else i % 2 = 0 end;
      insert into public.voetbal_fixtures (season, comp, round, day, spot, home, away) values
        (p_season, (array['ere', 'kkd'])[p_division], r, r, i, case when turn then b else a end, case when turn then a else b end),
        (p_season, (array['ere', 'kkd'])[p_division], r + n - 1, r + n - 1, i, case when turn then a else b end, case when turn then b else a end);
    end loop;
    t := array[t[1], t[n]] || t[2:n - 1];
  end loop;
end $$;
-- A round of the cup. In the first one eight clubs of the second division play for four places. Second teams stay out.
create or replace function public.voetbal__cup_draw(p_season uuid, p_round integer) returns void
language plpgsql volatile set search_path = '' as $$
declare t uuid[];
begin
  if p_round > 1 then
    select array_agg(q.id order by random()) into t from (select b.id from public.voetbal_bond_clubs b where b.season = p_season and not b.reserve
      and not exists (select 1 from public.voetbal_fixtures f where f.season = p_season and f.comp = 'beker' and b.id in (f.home, f.away) and public.voetbal__winner(f) <> b.id)) q;
  else select array_agg(q.id order by random()) into t from (select b.id from public.voetbal_bond_clubs b where b.season = p_season and b.division = 2 and not b.reserve order by b.club_id is null, random() limit 8) q; end if;
  insert into public.voetbal_fixtures (season, comp, round, day, spot, home, away)
    select p_season, 'beker', p_round, public.voetbal__cup_day(p_round), i, t[i * 2 - 1], t[i * 2] from generate_series(1, cardinality(t) / 2) i;
end $$;
create or replace function public.voetbal__po_draw(p_season uuid, p_round integer) returns void
language plpgsql volatile set search_path = '' as $$
declare six uuid[] := public.voetbal__six(p_season); w uuid[];
begin
  select array_agg(public.voetbal__winner(f) order by f.spot) into w from public.voetbal_fixtures f where f.season = p_season and f.comp = 'po' and f.round = p_round - 1;
  insert into public.voetbal_fixtures (season, comp, round, day, spot, home, away) select p_season, 'po', p_round, public.voetbal__po_day(p_round), q.spot, q.home, q.away from (values
    (1, 1, six[3], six[6]), (1, 2, six[4], six[5]), (2, 1, six[1], w[2]), (2, 2, six[2], w[1]), (3, 1, w[1], w[2]),
    (4, 1, (select t.club from public.voetbal__bond_table(p_season, 1) t where t.pos = 16), w[1])) q(round, spot, home, away) where q.round = p_round;
end $$;

create or replace function public.voetbal__bond_open(p_old uuid) returns public.voetbal_seasons
language plpgsql volatile set search_path = '' as $$
declare s public.voetbal_seasons; up uuid[]; down uuid[]; alive uuid;
begin
  insert into public.voetbal_seasons (starts) values ((now() at time zone 'Europe/Amsterdam')::date) returning * into s;
  if p_old is null then
    insert into public.voetbal_bond_clubs (season, nr, division, name, short, pattern, c1, c2, strength, reserve)
      select s.id, q.nr, q.division, q.name, q.short, q.pattern, q.c1, q.c2, q.strength, q.name like 'Jong %' from (values
      (0, 1, 'Archief FC', 'ARC', 'stripes', '#c8102e', '#a80c25', 74), (1, 1, 'Sporting Noord', 'SPN', 'panel', '#f4f4f1', '#1b2a4a', 70), (2, 1, 'Aap Ex', 'AAP', 'panel', '#f4f4f1', '#c0142b', 82), (3, 1, 'Feyenoot', 'FEN', 'halves', '#d01126', '#f4f4f1', 83),
      (4, 1, 'PSVee', 'PVE', 'stripes', '#e0162b', '#f4f4f1', 86), (5, 1, 'AZijn', 'AZN', 'plain', '#d81e2f', '#f4f4f1', 76), (6, 1, 'FC Twintig', 'TWI', 'plain', '#c4122f', '#ffffff', 75), (7, 1, 'FC Uitrecht', 'UIT', 'sash', '#d3152c', '#f4f4f1', 71),
      (8, 1, 'Vitesj', 'VIT', 'halves', '#ffd21f', '#151515', 60), (9, 1, 'SC Heerenveeg', 'HVG', 'stripes', '#1550a5', '#f4f4f1', 64), (10, 1, 'FC Groente', 'GRO', 'sleeves', '#f4f4f1', '#1a7f3c', 61), (11, 1, 'Spart An', 'SPA', 'stripes', '#d9142a', '#f4f4f1', 62),
      (12, 1, 'NECtar', 'NEC', 'sash', '#c1122c', '#1c7a43', 66), (13, 1, 'Go Ahead Evenals', 'GAE', 'plain', '#d81f2f', '#ffd21f', 65), (14, 1, 'PEC Zwollig', 'PEC', 'sleeves', '#1761b5', '#f4f4f1', 58), (15, 1, 'Fortuna Zittend', 'FOR', 'stripes', '#ffd21f', '#1a7f3c', 59),
      (16, 1, 'Heracleed', 'HER', 'stripes', '#151515', '#f4f4f1', 57), (17, 1, 'Excelsnor', 'EXC', 'halves', '#151515', '#d01126', 55),
      (18, 2, 'NAC Breedte', 'NAC', 'sash', '#ffd21f', '#151515', 56), (19, 2, 'Willem Twijfel', 'WIL', 'stripes', '#d3152c', '#1b3f8b', 57), (20, 2, 'ADO Den Gaap', 'ADO', 'stripes', '#ffd21f', '#1a7f3c', 56), (21, 2, 'De Graafschep', 'GRA', 'hoops', '#1550a5', '#f4f4f1', 54),
      (22, 2, 'Roda JeeCee', 'ROD', 'plain', '#ffd21f', '#151515', 53), (23, 2, 'Cambuurman', 'CAM', 'plain', '#ffd21f', '#1550a5', 55), (24, 2, 'Almere Stad in Zee', 'ALM', 'stripes', '#d01126', '#151515', 52), (25, 2, 'RKC Waalwijn', 'RKC', 'plain', '#ffd21f', '#1761b5', 51),
      (26, 2, 'FC Dordrek', 'DOR', 'sleeves', '#1a7f3c', '#f4f4f1', 49), (27, 2, 'FC Einthoofd', 'EIN', 'plain', '#1761b5', '#f4f4f1', 45), (28, 2, 'Helmond Spurt', 'HEL', 'stripes', '#d01126', '#151515', 42), (29, 2, 'MVVijf', 'MVV', 'sash', '#d01126', '#f4f4f1', 44),
      (30, 2, 'Telstaart', 'TEL', 'sleeves', '#f4f4f1', '#1550a5', 50), (31, 2, 'TOP Os', 'TOP', 'halves', '#d01126', '#f4f4f1', 41), (32, 2, 'VVV Venlos', 'VVV', 'stripes', '#ffd21f', '#151515', 47), (33, 2, 'FC Den Dronk', 'DRO', 'plain', '#5b2a86', '#ffd21f', 46),
      (34, 2, 'FC Emmer', 'EMM', 'checks', '#d01126', '#f4f4f1', 52), (35, 2, 'Volendans', 'VOL', 'plain', '#f47b20', '#151515', 54), (36, 2, 'Jong Oud', 'JOU', 'hoops', '#7a7a7a', '#f4f4f1', 45), (37, 2, 'Jong Geleerd', 'JGE', 'hoops', '#1b3f8b', '#ffd21f', 47)
      ) q(nr, division, name, short, pattern, c1, c2, strength);
  else
    -- Two up, two down, and whoever won the last match of the play-offs in the top division.
    up := public.voetbal__promoted(p_old); down := (select array_agg(t.club) from public.voetbal__bond_table(p_old, 1) t where t.pos > 16);
    select public.voetbal__winner(f) into alive from public.voetbal_fixtures f where f.season = p_old and f.comp = 'po' and f.round = 4;
    if (select b.division from public.voetbal_bond_clubs b where b.id = alive) = 2 then up := up || alive; down := down || (select t.club from public.voetbal__bond_table(p_old, 1) t where t.pos = 16); end if;
    insert into public.voetbal_bond_clubs (season, nr, division, name, short, pattern, c1, c2, strength, reserve, club_id)
      select s.id, b.nr, case when b.id = any(up) then 1 when b.id = any(down) then 2 else b.division end, b.name, b.short, b.pattern, b.c1, b.c2,
        greatest(38, least(90, round(b.strength + (random() - .5) * 9 + case when b.id = any(up) then 5 when b.id = any(down) then -5 else 0 end)))::smallint, b.reserve, b.club_id
      from public.voetbal_bond_clubs b where b.season = p_old;
  end if;
  perform public.voetbal__bond_league(s.id, 1); perform public.voetbal__bond_league(s.id, 2); perform public.voetbal__cup_draw(s.id, 1);
  return s;
end $$;

-- A match nobody played. The better team usually wins, at home a little more often.
create or replace function public.voetbal__bond_play(f public.voetbal_fixtures) returns void
language plpgsql volatile set search_path = '' as $$
declare gap double precision := (select (h.strength - a.strength + 5) / 42.0 from public.voetbal_bond_clubs h, public.voetbal_bond_clubs a where h.id = f.home and a.id = f.away);
begin
  f.s1 := public.voetbal__poisson(1.42 * exp(gap * .5)); f.s2 := public.voetbal__poisson(1.42 * exp(-gap * .5)); f.p1 := 0; f.p2 := 0;
  if f.comp in ('beker', 'po') and f.s1 = f.s2 then
    f.s1 := f.s1 + public.voetbal__poisson(.45 * exp(gap * .5)); f.s2 := f.s2 + public.voetbal__poisson(.45 * exp(-gap * .5));
    if f.s1 = f.s2 then f.p1 := 3 + floor(random() * 3); f.p2 := case when random() < .5 then f.p1 - 1 - floor(random() * 2) else f.p1 + 1 end; end if;
  end if;
  update public.voetbal_fixtures set status = 'done', by_people = false, s1 = f.s1, s2 = f.s2, p1 = f.p1, p2 = f.p2, y1 = least(6, public.voetbal__poisson(1.7)), y2 = least(6, public.voetbal__poisson(1.9)),
    r1 = (random() < .06)::int, r2 = (random() < .07)::int where id = f.id;
end $$;

-- What the paper of the federation is about: yesterday in numbers. [n] is the club with that number.
create or replace function public.voetbal__bond_facts(p_season uuid, p_day integer) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('decree', d.decree, 'points', d.points, 'reason', d.reason, 'victim', (select b.nr from public.voetbal_bond_clubs b where b.id = d.victim),
    'played', coalesce((select jsonb_agg(jsonb_build_array(f.comp, f.round, h.nr, a.nr, f.s1, f.s2, f.p1, f.p2, case when f.walked is not null then f.walked + 2 when f.by_people then 1 else 0 end) order by f.by_people desc, f.comp in ('beker', 'po') desc, abs(f.s1 - f.s2) desc)
      from (select * from public.voetbal_fixtures f where f.season = p_season and f.day = p_day and f.status = 'done' order by f.by_people desc, f.comp in ('beker', 'po') desc, abs(f.s1 - f.s2) desc limit 9) f join public.voetbal_bond_clubs h on h.id = f.home join public.voetbal_bond_clubs a on a.id = f.away), '[]'::jsonb),
    'first', (select b.nr from public.voetbal__bond_table(p_season, 1) t join public.voetbal_bond_clubs b on b.id = t.club where t.pos = 1), 'last', (select b.nr from public.voetbal__bond_table(p_season, 1) t join public.voetbal_bond_clubs b on b.id = t.club where t.pos = 18))
  from public.voetbal_bond_days d where d.season = p_season and d.day = p_day
$$;

-- Everything up to date. A new day waits until the last match of the old one is really over.
create or replace function public.voetbal__bond_tick() returns public.voetbal_seasons
language plpgsql volatile set search_path = '' as $$
declare s public.voetbal_seasons; f public.voetbal_fixtures; today integer; d integer; hit uuid;
begin
  select * into s from public.voetbal_seasons where not over order by nr desc limit 1;
  if s.id is not null and s.opened >= least(45, public.voetbal__bond_day(s)) and not exists (select 1 from public.voetbal_fixtures x where x.season = s.id and x.status = 'live') then return s; end if;
  perform pg_advisory_xact_lock(hashtext('voetbal_bond'));
  select * into s from public.voetbal_seasons where not over order by nr desc limit 1;
  if s.id is null then s := public.voetbal__bond_open(null); end if;
  -- Walked off and nobody came back: lost, 0-3.
  for f in select x.* from public.voetbal_fixtures x left join public.voetbal_rooms r on r.id = x.room where x.season = s.id and x.status = 'live' and (r.id is null or r.status <> 'live' or public.voetbal__gone(r) or r.started_at < now() - interval '3 hours') loop
    update public.voetbal_fixtures set status = 'done', by_people = true, walked = f.started_by, s1 = case when f.started_by = 1 then 0 else 3 end, s2 = case when f.started_by = 1 then 3 else 0 end, p1 = 0, p2 = 0 where id = f.id;
  end loop;
  loop
    today := least(45, public.voetbal__bond_day(s)); exit when s.opened >= today;
    exit when exists (select 1 from public.voetbal_fixtures x where x.season = s.id and x.day <= s.opened and x.status = 'live');
    d := s.opened + 1;
    for f in select * from public.voetbal_fixtures x where x.season = s.id and x.day < d and x.status = 'open' loop perform public.voetbal__bond_play(f); end loop;
    if d = 45 then
      update public.voetbal_seasons set over = true, opened = d, honours = jsonb_build_object(
        'ere', (select public.voetbal__bond_name(t.club) from public.voetbal__bond_table(s.id, 1) t where t.pos = 1), 'kkd', (select public.voetbal__bond_name(t.club) from public.voetbal__bond_table(s.id, 2) t where t.pos = 1),
        'beker', (select public.voetbal__bond_name(public.voetbal__winner(x)) from public.voetbal_fixtures x where x.season = s.id and x.comp = 'beker' and x.round = 6)) where id = s.id;
      s := public.voetbal__bond_open(s.id); continue;
    end if;
    for k in 2..6 loop if d = public.voetbal__cup_day(k - 1) + 1 then perform public.voetbal__cup_draw(s.id, k); end if; end loop;
    if d in (39, 40, 42, 43) then perform public.voetbal__po_draw(s.id, (array[1, 2, 3, 4])[array_position(array[39, 40, 42, 43], d)]); end if;
    -- A decree, never the same as yesterday. Now and then somebody loses points as well, and never a club that has nothing left to lose.
    hit := null; if d > 3 and d < 35 and random() < .09 then select b.id into hit from public.voetbal_bond_clubs b where b.season = s.id and not exists (select 1 from public.voetbal_bond_days x where x.victim = b.id) order by random() limit 1; end if;
    insert into public.voetbal_bond_days (season, day, decree, victim, points, reason) values (s.id, d, 1 + (coalesce((select x.decree from public.voetbal_bond_days x where x.season = s.id and x.day = d - 1), 0) + floor(random() * 15)::int) % 16, hit, case when hit is null then 0 else 1 + floor(random() * 2) end, case when hit is null then 0 else 1 + floor(random() * 6) end) on conflict do nothing;
    if d > 1 and d = today then
      insert into public.voetbal_papers (kind, season, day, is_open, facts, names) values ('bond', s.id, d - 1, true, public.voetbal__bond_facts(s.id, d - 1),
        (select jsonb_agg(public.voetbal__bond_name(b.id) order by b.nr) from public.voetbal_bond_clubs b where b.season = s.id)) on conflict do nothing;
    end if;
    update public.voetbal_seasons set opened = d where id = s.id returning * into s;
  end loop;
  return s;
end $$;

/* On the pitch -------------------------------------------------------------------------------------------- */
-- Kick-off of a match of the federation. Only once, and only today.
create or replace function public.voetbal__fixture_begin(r public.voetbal_rooms) returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  update public.voetbal_fixtures f set status = 'live', started_by = (public.voetbal__seat(r, r.host) - 1) / 4 + 1 from public.voetbal_seasons s
    where f.id = r.fixture and f.room = r.id and f.status = 'open' and s.id = f.season and not s.over and f.day = public.voetbal__bond_day(s);
  return found;
end $$;
create or replace function public.voetbal__fixture_done(r public.voetbal_rooms) returns void
language sql volatile set search_path = '' as $$
  update public.voetbal_fixtures f set status = 'done', by_people = true, s1 = r.s1, s2 = r.s2, p1 = r.p1, p2 = r.p2, y1 = q.y1, y2 = q.y2, r1 = q.r1, r2 = q.r2 from (
    select least(9, count(*) filter (where e->>1 = 'yellow' and (e->>2)::int between 0 and 10)) y1, least(9, count(*) filter (where e->>1 = 'yellow' and (e->>2)::int > 10)) y2,
      least(9, count(*) filter (where e->>1 = 'red' and (e->>2)::int between 0 and 10)) r1, least(9, count(*) filter (where e->>1 = 'red' and (e->>2)::int > 10)) r2 from jsonb_array_elements(r.log) e) q
  where f.id = r.fixture and f.room = r.id and f.status = 'live'
$$;
-- Into the dressing room of today's match of your club: a new one, or the one a club mate or the other club opened.
create or replace function public.voetbal_fixture_play(p_fixture uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); club uuid := public.voetbal__club_of(public.duel__me()); s public.voetbal_seasons := public.voetbal__bond_tick(); f public.voetbal_fixtures; h public.voetbal_bond_clubs; a public.voetbal_bond_clubs; r public.voetbal_rooms; seat integer; law jsonb; mine integer; foe integer;
begin
  select * into f from public.voetbal_fixtures where id = p_fixture and season = s.id for update;
  select * into h from public.voetbal_bond_clubs where id = f.home; select * into a from public.voetbal_bond_clubs where id = f.away;
  if f.id is null or club is null or club not in (coalesce(h.club_id, f.id), coalesce(a.club_id, f.id)) then return jsonb_build_object('error', 'not_your_match'); end if;
  if f.status = 'done' or f.day <> public.voetbal__bond_day(s) then return jsonb_build_object('error', 'too_late'); end if;
  select * into r from public.voetbal_rooms where id = f.room;
  if r.id is not null and not public.voetbal__gone(r) and r.status in ('lobby', 'live') then
    if not r.users @> array[me] and not r.is_open then update public.voetbal_rooms set known = known || jsonb_build_object(me::text, case when club = h.club_id then 1 else 5 end) where id = r.id; end if;
    return public.voetbal_join(null, r.id, null);
  end if;
  if f.status = 'live' then return jsonb_build_object('error', 'too_late'); end if;
  perform public.voetbal__leave_others(me); mine := case when club = h.club_id then 1 else 2 end; seat := mine * 4 - 3;
  foe := case when mine = 1 then a.strength else h.strength end; foe := case when foe < 50 then 1 when foe < 60 then 2 when foe < 76 then 3 else 4 end;
  law := '{"minutes": 4, "ref": 1}'::jsonb || coalesce((select public.voetbal__decree(d.decree) from public.voetbal_bond_days d where d.season = s.id and d.day = f.day), '{}') || jsonb_build_object('tv', true, 'mode', case when f.comp in ('beker', 'po') then 'both' else 'match' end, 'overtime', f.comp in ('beker', 'po'));
  for attempt in 1..8 loop
    begin
      insert into public.voetbal_rooms (code, host, rules, fill, users, seen, club1, club2, fixture, cards) values (public.party__code(), me, public.voetbal__rules(law), case when mine = 1 then array[3, foe] else array[foe, 3] end::smallint[],
        (array_fill(null::uuid, array[seat - 1]) || me || array_fill(null::uuid, array[8 - seat]))[1:8], (array_fill(null::timestamptz, array[seat - 1]) || now() || array_fill(null::timestamptz, array[8 - seat]))[1:8],
        h.club_id, a.club_id, f.id, jsonb_build_array(public.voetbal__bond_card(h.id, true), public.voetbal__bond_card(a.id, true), jsonb_build_object('comp', f.comp, 'round', f.round))) returning * into r;
      exit;
    exception when unique_violation then r := null; end;
  end loop;
  if r.id is null then raise exception 'try_again'; end if;
  update public.voetbal_fixtures set room = r.id where id = f.id;
  insert into public.notifications (user_id, kind, title, message)
    select m.user_id, 'social', public.voetbal__bond_name(h.id) || ' – ' || public.voetbal__bond_name(a.id), 'De kleedkamer is open voor jullie wedstrijd van vandaag. Ga naar Voetbal, Competities.'
    from public.voetbal_club_members m where m.club_id in (h.club_id, a.club_id) and m.user_id <> me
      and not exists (select 1 from public.notifications n where n.user_id = m.user_id and n.kind = 'social' and n.title = public.voetbal__bond_name(h.id) || ' – ' || public.voetbal__bond_name(a.id) and n.created_at > now() - interval '12 hours');
  return public.voetbal__answer(r);
end $$;

/* What a browser may ask ------------------------------------------------------------------------------------- */
create or replace function public.voetbal__fixture(f public.voetbal_fixtures) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'comp', f.comp, 'round', f.round, 'day', f.day, 'home', (select nr from public.voetbal_bond_clubs where id = f.home), 'away', (select nr from public.voetbal_bond_clubs where id = f.away),
    's1', f.s1, 's2', f.s2, 'p1', f.p1, 'p2', f.p2, 'status', f.status, 'real', f.by_people, 'walked', f.walked)
$$;
create or replace function public.voetbal_bond() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); club uuid := public.voetbal__club_of(public.duel__me()); s public.voetbal_seasons := public.voetbal__bond_tick(); own public.voetbal_bond_clubs; today integer := public.voetbal__bond_day(s);
begin
  select * into own from public.voetbal_bond_clubs where season = s.id and club_id = club;
  return jsonb_build_object('season', s.nr, 'day', least(today, 44), 'club', own.nr, 'boss', club is not null and (public.voetbal__club_owner(club) = me or public.archive_is_admin()), 'has_club', club is not null,
    'room', exists (select 1 from public.voetbal_bond_clubs b where b.season = s.id and b.division = 2 and b.club_id is null and not b.reserve),
    'clubs', (select jsonb_agg(public.voetbal__bond_card(b.id, false) || jsonb_build_object('nr', b.nr, 'division', b.division, 'reserve', b.reserve and b.club_id is null, 'club', b.club_id) order by b.nr) from public.voetbal_bond_clubs b where b.season = s.id),
    'tables', (select jsonb_agg((select jsonb_agg(jsonb_build_array(b.nr, t.played, t.won, t.drawn, t.lost, t.scored, t.against, t.points, t.taken) order by t.pos) from public.voetbal__bond_table(s.id, k) t join public.voetbal_bond_clubs b on b.id = t.club) order by k) from generate_series(1, 2) k),
    'days', (select jsonb_agg(jsonb_build_object('day', d.day, 'decree', d.decree, 'victim', (select b.nr from public.voetbal_bond_clubs b where b.id = d.victim), 'points', d.points, 'reason', d.reason) order by d.day desc) from public.voetbal_bond_days d where d.season = s.id and (d.day >= today - 1 or d.victim is not null)),
    'periods', (select coalesce(jsonb_agg(b.nr order by q.o), '[]'::jsonb) from unnest(public.voetbal__periods(s.id)) with ordinality q(id, o) join public.voetbal_bond_clubs b on b.id = q.id),
    'fixtures', coalesce((select jsonb_agg(public.voetbal__fixture(f) order by f.day, f.comp, f.round, f.spot) from public.voetbal_fixtures f where f.season = s.id and (f.comp in ('beker', 'po') or f.day between today - 1 and today + 1 or own.id in (f.home, f.away))), '[]'::jsonb),
    'honours', coalesce((select jsonb_agg(h.honours || jsonb_build_object('season', h.nr) order by h.nr desc) from (select * from public.voetbal_seasons where over order by nr desc limit 5) h), '[]'::jsonb),
    'paper', (select w.id from public.voetbal_papers w where w.kind = 'bond' and w.season = s.id and w.body is null and w.tries < 4 order by w.day desc limit 1),
    'left', extract(epoch from ((now() at time zone 'Europe/Amsterdam')::date + 1 - (now() at time zone 'Europe/Amsterdam')))::int);
end $$;
-- Any other round, to leaf through.
create or replace function public.voetbal_bond_round(p_comp text, p_round integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.voetbal__fixture(f) order by f.spot), '[]'::jsonb) from public.voetbal_fixtures f cross join (select public.duel__me() as id) me
  where me.id is not null and f.season = (select s.id from public.voetbal_seasons s where not s.over order by s.nr desc limit 1) and f.comp = p_comp and f.round = p_round
$$;
-- Your club takes over the lowest club of the second division, with its points and everything.
create or replace function public.voetbal_bond_enter() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); club uuid := public.voetbal__club_of(public.duel__me()); s public.voetbal_seasons := public.voetbal__bond_tick(); place uuid;
begin
  if club is null then return jsonb_build_object('error', 'no_club'); end if;
  if public.voetbal__club_owner(club) is distinct from me and not public.archive_is_admin() then raise exception 'not_the_owner' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('voetbal_bond'));
  if exists (select 1 from public.voetbal_bond_clubs where season = s.id and club_id = club) then return public.voetbal_bond(); end if;
  select b.id into place from public.voetbal__bond_table(s.id, 2) t join public.voetbal_bond_clubs b on b.id = t.club where b.club_id is null and not b.reserve order by t.pos desc limit 1;
  if place is null then return jsonb_build_object('error', 'bond_full'); end if;
  update public.voetbal_bond_clubs set club_id = club where id = place;
  return public.voetbal_bond();
end $$;
create or replace function public.voetbal_bond_quit() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); club uuid := public.voetbal__club_of(public.duel__me());
begin
  if club is null or (public.voetbal__club_owner(club) is distinct from me and not public.archive_is_admin()) then raise exception 'not_the_owner' using errcode = '42501'; end if;
  update public.voetbal_bond_clubs b set club_id = null from public.voetbal_seasons s where s.id = b.season and not s.over and b.club_id = club;
  return public.voetbal_bond();
end $$;
-- The federation's own paper: the newest one that is still empty. Whoever looks first asks for it.
create or replace function public.voetbal__bond_paper_ask(p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare w public.voetbal_papers;
begin
  if not exists (select 1 from public.profiles where id = p_user) then return null; end if;
  select * into w from public.voetbal_papers where kind = 'bond' and body is null order by created_at desc limit 1 for update;
  if w.id is null or w.created_at < now() - interval '2 days' then return null; end if;
  return public.voetbal__paper_turn(w, p_user);
end $$;

/* Rights ------------------------------------------------------------------------------------------------------ */
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
    and (p.proname like 'voetbal\_\_bond%' or p.proname like 'voetbal\_bond%' or p.proname like 'voetbal\_\_fixture%' or p.proname in ('voetbal_fixture_play', 'voetbal__cup_day', 'voetbal__po_day', 'voetbal__poisson', 'voetbal__decree', 'voetbal__winner', 'voetbal__periods', 'voetbal__promoted', 'voetbal__six', 'voetbal__cup_draw', 'voetbal__po_draw')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    if f.proname not like 'voetbal\_\_%' then execute format('grant execute on function %s to authenticated', f.signature); end if;
  end loop;
end $$;
grant execute on function public.voetbal__bond_paper_ask(uuid) to service_role;
commit;
