-- Het Archief: SLAGWERK, the best score of everybody on every song and level. After games-tegenslag.sql;
-- safe to run again.
--
-- The song is judged in the player's own browser, so a score can never be proven here. What the database
-- does: it starts and ends every run itself, takes each run once, and refuses what cannot have been played
-- (too fast, more points than the notes are worth). There is nothing to win: no credits, only a place.

begin;

create table if not exists public.slag_scores (
  user_id uuid not null references public.profiles(id) on delete cascade,
  song text not null check (length(song) between 7 and 300),
  level smallint not null check (level between 0 and 4),
  score integer not null check (score >= 0),
  stars smallint not null check (stars between 0 and 6),
  perfect integer not null, good integer not null, miss integer not null, streak integer not null,
  plays integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, song, level)
);
-- part: 0 everything, 1 vocals, 2 drums, 3 bass, 4 lead. speed: how fast the best score was played.
alter table public.slag_scores add column if not exists part smallint not null default 0 check (part between 0 and 4);
alter table public.slag_scores add column if not exists speed real not null default 1 check (speed between 1 and 2);
do $$ begin
  if (select count(*) from pg_index i where i.indrelid = 'public.slag_scores'::regclass and i.indisprimary and i.indnkeyatts = 3) > 0 then
    alter table public.slag_scores drop constraint slag_scores_pkey, add primary key (user_id, song, level, part);
  end if;
end $$;
drop index if exists public.slag_scores_top;
create index if not exists slag_scores_board on public.slag_scores (song, part, level, score desc, updated_at);

create table if not exists public.slag_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  song text not null,
  level smallint not null,
  started_at timestamptz not null default clock_timestamp(),
  done boolean not null default false
);
alter table public.slag_runs add column if not exists part smallint not null default 0;
alter table public.slag_runs add column if not exists speed real not null default 1;
create index if not exists slag_runs_user on public.slag_runs (user_id, started_at desc);

-- Functions only: nobody reads or writes the tables themselves.
alter table public.slag_scores enable row level security;
alter table public.slag_runs enable row level security;
revoke all on public.slag_scores, public.slag_runs from public, anon, authenticated;

drop function if exists public.slag_start(text, integer);
create or replace function public.slag_start(p_song text, p_level integer, p_part integer default 0, p_speed real default 1) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); made uuid;
begin
  if p_song is null or p_level is null or p_level not between 0 and 4 or p_part is null or p_part not between 0 and 4 or p_speed is null or p_speed not between 1 and 2 or length(p_song) not between 7 and 300 or p_song not like 'music/%' then return jsonb_build_object('error', 'invalid'); end if;
  perform pg_advisory_xact_lock(hashtext('slag'), hashtext(me::text));
  delete from public.slag_runs where user_id = me and started_at < now() - interval '3 hours';
  if (select count(*) from public.slag_runs where user_id = me and started_at > now() - interval '1 hour') >= 150 then return jsonb_build_object('error', 'too_many'); end if;
  insert into public.slag_runs (user_id, song, level, part, speed) values (me, p_song, p_level, p_part, p_speed) returning id into made;
  return jsonb_build_object('run', made);
end $$;

create or replace function public.slag_finish(p_run uuid, p_score integer, p_stars integer, p_perfect integer, p_good integer, p_miss integer, p_streak integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.slag_runs; hits integer; total integer; took double precision; mine public.slag_scores;
begin
  update public.slag_runs set done = true where id = p_run and user_id = me and not done and started_at > now() - interval '3 hours' returning * into r;
  if r.id is null then return jsonb_build_object('error', 'unknown_run'); end if;
  if p_score is null or p_stars is null or p_perfect is null or p_good is null or p_miss is null or p_streak is null
    or least(p_score, p_stars, p_perfect, p_good, p_miss, p_streak) < 0 or p_stars > 6 or greatest(p_perfect, p_good, p_miss) > 20000 or p_score > 50000000 then return jsonb_build_object('error', 'invalid'); end if;
  hits := p_perfect + p_good; total := hits + p_miss; took := extract(epoch from clock_timestamp() - r.started_at);
  -- At most fourteen notes a second at the normal tempo; 36 a note and 12 a beat for holding, times four,
  -- times two, times the tempo.
  if total < 4 or p_streak > hits or took < 8 or total > took * 14 * r.speed or p_score > ((p_perfect * 36::bigint + p_good * 30::bigint) * 8 + took * 4 * 12 * 8 * r.speed) * r.speed + 1
    or (p_stars >= 5 and hits < total * .6) or (p_stars = 6 and hits < total * .85) then return jsonb_build_object('error', 'impossible'); end if;
  if not exists (select 1 from public.slag_scores where user_id = me and song = r.song and level = r.level and part = r.part) and (select count(*) from public.slag_scores where user_id = me) >= 3000 then return jsonb_build_object('error', 'too_many'); end if;
  insert into public.slag_scores as s (user_id, song, level, part, speed, score, stars, perfect, good, miss, streak) values (me, r.song, r.level, r.part, r.speed, p_score, p_stars, p_perfect, p_good, p_miss, p_streak)
    on conflict (user_id, song, level, part) do update set plays = s.plays + 1, stars = greatest(s.stars, excluded.stars),
      speed = case when excluded.score > s.score then excluded.speed else s.speed end, score = greatest(s.score, excluded.score),
      perfect = case when excluded.score > s.score then excluded.perfect else s.perfect end, good = case when excluded.score > s.score then excluded.good else s.good end,
      miss = case when excluded.score > s.score then excluded.miss else s.miss end, streak = case when excluded.score > s.score then excluded.streak else s.streak end,
      updated_at = case when excluded.score > s.score then now() else s.updated_at end
    returning * into mine;
  return jsonb_build_object('best', mine.score, 'stars', mine.stars, 'place', 1 + (select count(*) from public.slag_scores o where o.song = r.song and o.level = r.level and o.part = r.part and (o.score > mine.score or (o.score = mine.score and o.updated_at < mine.updated_at))));
end $$;

-- The best ten, and where you are yourself.
drop function if exists public.slag_board(text, integer);
create or replace function public.slag_board(p_song text, p_level integer, p_part integer default 0) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (select score, updated_at from public.slag_scores where user_id = public.duel__me() and song = p_song and level = p_level and part = p_part)
  select jsonb_build_object('mine', (select jsonb_build_object('score', m.score, 'place', 1 + (select count(*) from public.slag_scores o where o.song = p_song and o.level = p_level and o.part = p_part and (o.score > m.score or (o.score = m.score and o.updated_at < m.updated_at)))) from mine m),
   'top', coalesce((select jsonb_agg(to_jsonb(t)) from (
    select s.user_id, p.username, p.avatar_url, p.avatar_position, s.score, s.stars, round(s.speed::numeric, 2) as speed from public.slag_scores s join public.profiles p on p.id = s.user_id
    where s.song = p_song and s.level = p_level and s.part = p_part order by s.score desc, s.updated_at limit 10) t), '[]'::jsonb)) where public.duel__me() is not null
$$;

-- Your own scores on everything, and who has the most stars over all songs and levels.
create or replace function public.slag_home() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'mine', coalesce((select jsonb_object_agg(x.song, x.levels) from (select song, jsonb_object_agg(part || '-' || level, jsonb_build_object('score', score, 'stars', stars)) as levels from public.slag_scores where user_id = public.duel__me() group by song) x), '{}'::jsonb),
    'top', coalesce((select jsonb_agg(to_jsonb(t)) from (
      select s.user_id, p.username, p.avatar_url, p.avatar_position, sum(s.stars)::integer as stars from public.slag_scores s join public.profiles p on p.id = s.user_id
      group by s.user_id, p.username, p.avatar_url, p.avatar_position having sum(s.stars) > 0 order by sum(s.stars) desc, max(s.updated_at) limit 10) t), '[]'::jsonb)) where public.duel__me() is not null
$$;

revoke all on function public.slag_start(text, integer, integer, real), public.slag_finish(uuid, integer, integer, integer, integer, integer, integer), public.slag_board(text, integer, integer), public.slag_home() from public, anon, authenticated;
grant execute on function public.slag_start(text, integer, integer, real), public.slag_finish(uuid, integer, integer, integer, integer, integer, integer), public.slag_board(text, integer, integer), public.slag_home() to authenticated;

commit;
