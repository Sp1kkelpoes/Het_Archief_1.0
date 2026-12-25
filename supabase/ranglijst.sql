-- Het Archief: the leaderboards on the Games page for football, Slagwerk and the house games. After
-- voetbal.sql, slagwerk.sql and huis.sql; safe to run again. Tegenslag has its own in game_board().
--
-- Football results come from the browser that runs the match (see voetbal_score): what is counted here is
-- as trustworthy as that. That is why there are no credits for a place.
begin;

-- Which footballer everybody was, so a goal can be somebody's goal. Matches from before this do not say.
alter table public.voetbal_results add column if not exists spots smallint[];

create or replace function public.site_boards() returns jsonb
language sql stable security definer set search_path = '' as $$
  with seats as (
    select h.id, h.users[i] as user_id, (i - 1) / 4 + 1 as team, h.winner, h.log, case when h.spots is not null then (i - 1) / 4 * 11 + h.spots[i] end as man,
      (select count(u) from unnest(case when i <= 4 then h.users[5:8] else h.users[1:4] end) u) > 0 as people
    from public.voetbal_results h cross join generate_series(1, 8) i where h.users[i] is not null
  ), football as (
    select s.user_id, count(*)::int as played, count(*) filter (where s.winner = s.team)::int as won,
      sum(case when s.winner = s.team then case when s.people then 3 else 1 end when s.winner = 0 and s.people then 1 else 0 end)::int as points,
      sum((select count(*) from jsonb_array_elements(s.log) e where e->>1 = 'goal' and (e->>2)::int = s.man))::int as goals,
      sum((select count(*) from jsonb_array_elements(s.log) e where e->>1 = 'red' and (e->>2)::int = s.man))::int as reds
    from seats s group by s.user_id
  ), stars as (
    select user_id, sum(stars)::int as stars, count(*)::int as songs from public.slag_scores group by user_id
  )
  select jsonb_build_object(
    'voetbal', coalesce((select jsonb_agg(to_jsonb(t) order by t.points desc, t.goals desc, t.won desc, t.played) from (select f.*, p.username, p.avatar_url, p.avatar_position from football f join public.profiles p on p.id = f.user_id order by f.points desc, f.goals desc, f.won desc, f.played limit 25) t), '[]'::jsonb),
    'slagwerk', coalesce((select jsonb_agg(to_jsonb(t) order by t.stars desc, t.songs) from (select f.*, p.username, p.avatar_url, p.avatar_position from stars f join public.profiles p on p.id = f.user_id where f.stars > 0 order by f.stars desc, f.songs limit 25) t), '[]'::jsonb),
    'huis', coalesce((select jsonb_agg(to_jsonb(t) order by t.won desc) from (select b.user_id, max(b.pay - b.bet) as won, p.username, p.avatar_url, p.avatar_position from public.huis_bets b join public.profiles p on p.id = b.user_id where b.pay > b.bet group by b.user_id, p.username, p.avatar_url, p.avatar_position order by max(b.pay - b.bet) desc limit 25) t), '[]'::jsonb))
  where public.duel__me() is not null
$$;
revoke all on function public.site_boards() from public, anon, authenticated;
grant execute on function public.site_boards() to authenticated;

commit;
