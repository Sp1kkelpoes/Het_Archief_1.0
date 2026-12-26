-- Het Archief: what belongs to football off the pitch. A page for every club with photos and GIFs, and
-- every newspaper ever printed. Run after voetbal.sql; safe to run again.
begin;

/* A page for a club ----------------------------------------------------------------------------------- */
alter table public.voetbal_clubs add column if not exists motto text not null default '';
alter table public.voetbal_clubs add column if not exists about text not null default '';
alter table public.voetbal_clubs add column if not exists banner text;
alter table public.voetbal_clubs add column if not exists logo text;
create table if not exists public.voetbal_club_photos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.voetbal_clubs(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  url text not null,
  created_at timestamptz not null default now()
);
create index if not exists voetbal_club_photos_club on public.voetbal_club_photos (club_id, created_at desc);
create index if not exists voetbal_club_photos_user on public.voetbal_club_photos (user_id);
alter table public.voetbal_club_photos enable row level security;
revoke all on public.voetbal_club_photos from public, anon, authenticated;

-- A picture is a GIF from Klipy or something you uploaded to a folder of your own. Never an address from elsewhere.
create or replace function public.voetbal__picture(p text, p_user uuid) returns text
language sql immutable set search_path = '' as $$
  select p where char_length(p) < 500 and (p ~ '^https://static\.klipy\.com/[A-Za-z0-9_./-]+$'
    or (p ~ '^https://ggwliswzrgquzxydgryd\.supabase\.co/storage/v1/object/public/chat-images/[0-9a-f-]{36}/[A-Za-z0-9_.-]+$' and split_part(p, '/', 9) = p_user::text))
$$;
create or replace function public.voetbal_club(p_club uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.voetbal__club_card(c.id, false) || jsonb_build_object('motto', c.motto, 'about', c.about, 'banner', c.banner, 'logo', c.logo, 'since', c.created_at, 'open', c.is_open,
    'member', coalesce(me.club = c.id, false), 'boss', public.voetbal__club_owner(c.id) = me.id or public.archive_is_admin(), 'owner', public.voetbal__club_owner(c.id),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'avatar_url', p.avatar_url, 'avatar_position', p.avatar_position) order by m.joined_at, m.user_id)
      from public.voetbal_club_members m join public.profiles p on p.id = m.user_id where m.club_id = c.id), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'url', f.url, 'by', (select p.username from public.profiles p where p.id = f.user_id), 'mine', f.user_id = me.id) order by f.created_at desc)
      from public.voetbal_club_photos f where f.club_id = c.id), '[]'::jsonb),
    'table', (select to_jsonb(t) - 'club' from public.voetbal__club_table() t where t.club = c.id),
    'last', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select h.id, h.ended_at, case when h.club1 = c.id then 1 else 2 end as team, h.s1, h.s2, h.p1, h.p2, h.winner, case when h.club1 = c.id then h.name2 else h.name1 end as foe_club
      from public.voetbal_results h where (h.club1 = c.id and h.real1) or (h.club2 = c.id and h.real2) order by h.ended_at desc limit 8) x), '[]'::jsonb))
  from public.voetbal_clubs c cross join (select public.duel__me() as id, public.voetbal__club_of(public.duel__me()) as club) me where c.id = p_club
$$;
create or replace function public.voetbal_club_profile(p_club uuid, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); c public.voetbal_clubs;
begin
  select * into c from public.voetbal_clubs where id = p_club for update;
  if c.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if public.voetbal__club_owner(p_club) is distinct from me and not public.archive_is_admin() then raise exception 'not_the_owner' using errcode = '42501'; end if;
  if (nullif(p->>'banner', '') is not null and p->>'banner' is distinct from c.banner and public.voetbal__picture(p->>'banner', me) is null)
    or (nullif(p->>'logo', '') is not null and p->>'logo' is distinct from c.logo and public.voetbal__picture(p->>'logo', me) is null) then return jsonb_build_object('error', 'picture'); end if;
  update public.voetbal_clubs set motto = case when p ? 'motto' then public.voetbal__clean(p->>'motto', 80) else motto end, about = case when p ? 'about' then coalesce((select string_agg(public.voetbal__clean(l, 600), E'\n' order by o) from regexp_split_to_table(left(btrim(p->>'about'), 600), E'\r?\n') with ordinality q(l, o) where o <= 25), '') else about end,
    banner = case when p ? 'banner' then nullif(p->>'banner', '') else banner end, logo = case when p ? 'logo' then nullif(p->>'logo', '') else logo end where id = p_club;
  return public.voetbal_club(p_club);
end $$;
create or replace function public.voetbal_club_photo(p_url text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); club uuid := public.voetbal__club_of(public.duel__me());
begin
  if club is null then return jsonb_build_object('error', 'no_club'); end if;
  if public.voetbal__picture(p_url, me) is null then return jsonb_build_object('error', 'picture'); end if;
  perform 1 from public.voetbal_clubs where id = club for update;
  if (select count(*) from public.voetbal_club_photos where club_id = club) >= 60 then return jsonb_build_object('error', 'wall_full'); end if;
  insert into public.voetbal_club_photos (club_id, user_id, url) values (club, me, p_url);
  return public.voetbal_club(club);
end $$;
create or replace function public.voetbal_club_photo_remove(p_photo uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); f public.voetbal_club_photos;
begin
  select * into f from public.voetbal_club_photos where id = p_photo for update;
  if f.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if f.user_id is distinct from me and public.voetbal__club_owner(f.club_id) is distinct from me and not public.archive_is_admin() then raise exception 'not_yours' using errcode = '42501'; end if;
  delete from public.voetbal_club_photos where id = f.id;
  return public.voetbal_club(f.club_id);
end $$;

/* The newspapers ------------------------------------------------------------------------------------------ */
-- One after every match, written by Gemini out of numbers. Names are only put in on the screen: the paper
-- itself says [3] for the man on place 3, and [T1] or [T2] for the teams.
create table if not exists public.voetbal_papers (
  id uuid primary key default gen_random_uuid(),
  nr bigint generated always as identity,
  kind text not null default 'match' check (kind in ('match', 'bond')),
  room uuid, round integer,
  -- For the papers of the federation: which season and which day.
  season uuid, day integer,
  users uuid[] not null default '{}',
  is_open boolean not null default false,
  club1 uuid, club2 uuid, name1 text, name2 text,
  s1 smallint, s2 smallint, p1 smallint, p2 smallint,
  -- What happened, in numbers, and who stood on which place.
  facts jsonb not null default '{}',
  names jsonb not null default '[]',
  body jsonb,
  tries smallint not null default 0,
  asked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (room, round),
  unique (season, day)
);
create index if not exists voetbal_papers_time on public.voetbal_papers (created_at desc);
create index if not exists voetbal_papers_users on public.voetbal_papers using gin (users);
alter table public.voetbal_papers enable row level security;
revoke all on public.voetbal_papers from public, anon, authenticated;

create or replace function public.voetbal__number(p jsonb, p_low integer, p_high integer) returns integer
language sql immutable set search_path = '' as $$ select case when p #>> '{}' ~ '^-?\d{1,4}$' then greatest(p_low, least(p_high, (p #>> '{}')::int)) else p_low end $$;
create or replace function public.voetbal__facts(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'counts', coalesce((select jsonb_object_agg(k, public.voetbal__number(p->'counts'->k, 0, 999)) from unnest(array['dead', 'crack', 'limb', 'stamp', 'boot', 'beg', 'pole', 'invasion', 'front', 'behead', 'throat', 'snap', 'shade', 'plane', 'van', 'bare', 'law',
      'nuke', 'ballbomb', 'server', 'crane', 'taken', 'dumped', 'feast', 'drones', 'bees', 'allergy', 'ascend', 'hang', 'splurt', 'slip', 'choked', 'refkill', 'purge', 'brawl', 'collapse', 'sky', 'pull', 'critical', 'revived', 'grave', 'police', 'cuffed', 'caught',
      'pubgo', 'pubback', 'wetself', 'pee', 'sugar', 'kaboom', 'taxi', 'scooter', 'strike']) k where jsonb_typeof(p->'counts') = 'object' and public.voetbal__number(p->'counts'->k, 0, 999) > 0), '{}'::jsonb),
    -- minute, what, who, by whom, with which weapon
    'told', coalesce((select jsonb_agg(jsonb_build_array(public.voetbal__number(e->0, 0, 120), e->>1, public.voetbal__number(e->2, -1, 21), public.voetbal__number(e->3, -2, 21), public.voetbal__number(e->4, 0, 13)) order by o) from (
      select e, o from jsonb_array_elements(case when jsonb_typeof(p->'told') = 'array' then p->'told' else '[]' end) with ordinality q(e, o)
      where jsonb_typeof(e) = 'array' and e->>1 in ('dead', 'limb', 'revived', 'grave', 'kaboom', 'cuffed', 'goal', 'own', 'red') order by o limit 16) q), '[]'::jsonb))
$$;
create or replace function public.voetbal__paper_seen(w public.voetbal_papers, p_user uuid) returns boolean
language sql stable set search_path = '' as $$ select w.is_open or w.kind = 'bond' or w.users @> array[p_user] or public.voetbal__club_of(p_user) in (w.club1, w.club2) $$;

-- May this match have a paper now? The first word is for whoever ran the match, after a while anybody who played.
create or replace function public.voetbal__paper_ask(p_room uuid, p_user uuid, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r public.voetbal_rooms; w public.voetbal_papers;
begin
  select * into w from public.voetbal_papers where room = p_room and round = public.voetbal__number(p->'round', 0, 9999) for update;
  if w.id is null then
    select * into r from public.voetbal_rooms d where d.id = p_room and d.users @> array[p_user];
    if r.id is null or r.status <> 'done' or r.round is distinct from public.voetbal__number(p->'round', 0, 9999) then return null; end if;
    if r.users[r.runner] is distinct from p_user and r.ended_at > now() - interval '12 seconds' then return null; end if;
    insert into public.voetbal_papers (room, round, users, is_open, club1, club2, name1, name2, s1, s2, p1, p2, facts, names)
      values (r.id, r.round, array_remove(r.users, null), r.is_open or coalesce(r.rules->>'tv' = 'true', false), r.club1, r.club2,
        coalesce(r.cards->0->>'name', (select name from public.voetbal_clubs where id = r.club1)), coalesce(r.cards->1->>'name', (select name from public.voetbal_clubs where id = r.club2)), r.s1, r.s2, r.p1, r.p2, public.voetbal__facts(p),
        coalesce((select jsonb_agg(public.voetbal__clean(p->'names'->>i, 20) order by i) from generate_series(0, 21) i where jsonb_typeof(p->'names') = 'array'), '[]'::jsonb))
      on conflict do nothing returning * into w;
    if w.id is null then return null; end if;
  elsif not p_user = any(w.users) then return null; end if;
  return public.voetbal__paper_turn(w, p_user);
end $$;
-- Four tries for one paper, and together with everything else Gemini does here no more than it may.
create or replace function public.voetbal__paper_turn(w public.voetbal_papers, p_user uuid) returns jsonb
language plpgsql volatile set search_path = '' as $$
begin
  if w.body is not null or w.tries >= 4 or w.asked_at > now() - interval '45 seconds' then return null; end if;
  delete from public.party_gem_calls where at < now() - interval '1 day';
  if (select count(*) from public.party_gem_calls where at > now() - interval '1 minute') >= 11
    or (select count(*) from public.party_gem_calls where user_id = p_user and at > now() - interval '1 hour') >= 60 then return null; end if;
  insert into public.party_gem_calls (user_id) values (p_user);
  update public.voetbal_papers set tries = tries + 1, asked_at = now() where id = w.id;
  return jsonb_build_object('id', w.id, 'kind', w.kind, 'nr', w.nr, 's1', w.s1, 's2', w.s2, 'p1', w.p1, 'p2', w.p2, 'day', w.day) || w.facts;
end $$;

create or replace function public.voetbal__sheet(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('name', public.voetbal__clean(p->>'name', 40), 'head', public.voetbal__clean(p->>'head', 110), 'lead', public.voetbal__clean(p->>'lead', 420),
    'parts', coalesce((select jsonb_agg(jsonb_build_array(public.voetbal__clean(e->>0, 80), public.voetbal__clean(e->>1, 700)) order by o) from (
      select e, o from jsonb_array_elements(case when jsonb_typeof(p->'parts') = 'array' then p->'parts' else '[]' end) with ordinality q(e, o) where jsonb_typeof(e) = 'array' and char_length(coalesce(e->>1, '')) > 10 order by o limit 5) q), '[]'::jsonb),
    'quote', jsonb_build_array(public.voetbal__clean(p->'quote'->>0, 200), public.voetbal__clean(p->'quote'->>1, 80)),
    'small', coalesce((select jsonb_agg(public.voetbal__clean(e, 180) order by o) from (select e, o from jsonb_array_elements_text(case when jsonb_typeof(p->'small') = 'array' then p->'small' else '[]' end) with ordinality q(e, o) order by o limit 5) q), '[]'::jsonb),
    'weather', public.voetbal__clean(p->>'weather', 160))
$$;
create or replace function public.voetbal__paper_say(p_id uuid, p_body jsonb) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare nl jsonb := public.voetbal__sheet(p_body->'nl'); en jsonb := public.voetbal__sheet(p_body->'en');
begin
  if char_length(nl->>'head') < 5 or char_length(nl->>'lead') < 20 or jsonb_array_length(nl->'parts') = 0 then return false; end if;
  if char_length(en->>'head') < 5 or jsonb_array_length(en->'parts') = 0 then en := nl; end if;
  update public.voetbal_papers set body = jsonb_build_object('nl', nl, 'en', en) where id = p_id and body is null;
  return found;
end $$;

create or replace function public.voetbal__paper(w public.voetbal_papers) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', w.id, 'nr', w.nr, 'kind', w.kind, 'at', w.created_at, 'day', w.day, 'club1', w.name1, 'club2', w.name2, 's1', w.s1, 's2', w.s2, 'p1', w.p1, 'p2', w.p2)
$$;
-- The archive, newest first; p_before for the next page. Only papers that were really printed.
create or replace function public.voetbal_papers(p_before bigint default null, p_kind text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.nr desc), '[]'::jsonb) from (
    select w.nr, public.voetbal__paper(w) || jsonb_build_object('names', w.names, 'nl', jsonb_build_object('name', w.body->'nl'->'name', 'head', w.body->'nl'->'head'), 'en', jsonb_build_object('name', w.body->'en'->'name', 'head', w.body->'en'->'head'), 'dead', w.facts->'counts'->'dead') as j
    from public.voetbal_papers w cross join (select public.duel__me() as id) me
    where w.body is not null and public.voetbal__paper_seen(w, me.id) and (p_before is null or w.nr < p_before) and (p_kind is null or w.kind = p_kind)
    order by w.nr desc limit 24) x
$$;
create or replace function public.voetbal_paper(p_paper uuid default null, p_room uuid default null, p_round integer default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.voetbal__paper(w) || jsonb_build_object('names', w.names, 'facts', w.facts, 'body', w.body) from public.voetbal_papers w
  where (w.id = p_paper or (w.room = p_room and w.round = p_round)) and public.voetbal__paper_seen(w, public.duel__me()) limit 1
$$;

/* Rights ------------------------------------------------------------------------------------------------------ */
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('voetbal__picture', 'voetbal_club', 'voetbal_club_profile', 'voetbal_club_photo', 'voetbal_club_photo_remove', 'voetbal__number', 'voetbal__facts', 'voetbal__paper_seen', 'voetbal__paper_ask', 'voetbal__paper_turn', 'voetbal__sheet', 'voetbal__paper_say', 'voetbal__paper', 'voetbal_papers', 'voetbal_paper') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    if f.proname not like 'voetbal\_\_%' then execute format('grant execute on function %s to authenticated', f.signature); end if;
  end loop;
end $$;
grant execute on function public.voetbal__paper_ask(uuid, uuid, jsonb), public.voetbal__paper_say(uuid, jsonb) to service_role;
commit;
