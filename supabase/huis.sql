-- Het Archief: House Games, rain and tips ("huis"). Run after kist.sql; safe to run again.
--
-- Everything is played with the same play credits as the boxes. The database draws, keeps
-- secrets (mines, the tower, the dealer's card, the moment of the crash) and pays; a browser
-- only says what somebody does. Draws come from the player's own seeds (kist__next), rounds
-- for everybody from a seed of their own whose hash is shown before anybody can stake.
begin;

create table if not exists public.huis_bets (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null, bet bigint not null, pay bigint not null, info jsonb not null default '{}',
  nonce integer, hash text, at timestamptz not null default now()
);
create index if not exists huis_bets_recent on public.huis_bets (at desc);
create index if not exists huis_bets_user on public.huis_bets (user_id, id desc);
-- A game somebody is in the middle of; one per kind.
create table if not exists public.huis_games (
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null, id uuid not null default gen_random_uuid(), bet bigint not null, state jsonb not null,
  nonce integer not null, hash text not null, at timestamptz not null default now(),
  primary key (user_id, kind)
);
-- Rounds everybody plays together: crash and the wheel.
create table if not exists public.huis_rounds (
  id uuid primary key default gen_random_uuid(), n bigint generated always as identity,
  kind text not null, server text not null, result numeric not null,
  starts_at timestamptz not null, ends_at timestamptz not null, done boolean not null default false
);
create index if not exists huis_rounds_last on public.huis_rounds (kind, n desc);
create table if not exists public.huis_stakes (
  round_id uuid not null references public.huis_rounds(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  pick text not null default '', bet bigint not null, auto numeric, out_at numeric, pay bigint not null default 0,
  primary key (round_id, user_id, pick)
);
create index if not exists huis_stakes_user on public.huis_stakes (user_id);
-- Rain: every half hour a pot is shared by who is there. One row is always the next one.
create table if not exists public.huis_rain (
  id bigint generated always as identity primary key, pot bigint not null default 50,
  starts_at timestamptz not null, ends_at timestamptz not null, done boolean not null default false, called uuid references public.profiles(id) on delete set null
);
create table if not exists public.huis_rain_in (
  rain_id bigint not null references public.huis_rain(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  weight integer not null, got bigint not null default 0, primary key (rain_id, user_id)
);
create index if not exists huis_rain_in_user on public.huis_rain_in (user_id);
create index if not exists huis_rain_called on public.huis_rain (called);
-- The question somebody has to answer before joining the rain. Only the database knows the answer.
create table if not exists public.huis_rain_ask (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  rain_id bigint not null references public.huis_rain(id) on delete cascade,
  answer text not null, tries integer not null default 1
);
create index if not exists huis_rain_ask_rain on public.huis_rain_ask (rain_id);
-- There is no largest bet: you can stake whatever you have.
alter table public.huis_bets alter column bet type bigint, alter column pay type bigint;
alter table public.huis_games alter column bet type bigint;
alter table public.huis_stakes alter column bet type bigint, alter column pay type bigint;
alter table public.huis_rain alter column pot type bigint;
alter table public.huis_rain_in alter column got type bigint;

alter table public.huis_bets enable row level security;
alter table public.huis_games enable row level security;
alter table public.huis_rounds enable row level security;
alter table public.huis_stakes enable row level security;
alter table public.huis_rain enable row level security;
alter table public.huis_rain_in enable row level security;
alter table public.huis_rain_ask enable row level security;
revoke all on public.huis_bets, public.huis_games, public.huis_rounds, public.huis_stakes, public.huis_rain, public.huis_rain_in, public.huis_rain_ask from public, anon, authenticated;

/* The pay tables: the same as js/huis/regels.js ------------------------------------------- */
create or replace function public.huis__tables() returns jsonb
language sql immutable set search_path = '' as $$ select '{"plinko":{"laag-8":[5.5,2.6,1.3,0.8,0.5,0.8,1.3,2.6,5.5],"laag-12":[10,5.5,3,1.8,1.1,0.7,0.5,0.7,1.1,1.8,3,5.5,10],"laag-16":[16,9,5.5,3,2.3,1.5,1,0.7,0.5,0.7,1,1.5,2.3,3,5.5,9,16],"midden-8":[13,3.5,1.3,0.6,0.4,0.6,1.3,3.5,13],"midden-12":[33,11.5,4,2,1,0.6,0.4,0.6,1,2,4,11.5,33],"midden-16":[110,39,15,6.5,2.9,1.4,0.8,0.5,0.4,0.5,0.8,1.4,2.9,6.5,15,39,110],"hoog-8":[29,4.5,1.1,0.4,0.2,0.4,1.1,4.5,29],"hoog-12":[170,31.5,6.5,1.8,0.6,0.3,0.2,0.3,0.6,1.8,6.5,31.5,170],"hoog-16":[1000,179.5,38.5,9.5,2.5,1.2,0.5,0.3,0.2,0.3,0.5,1.2,2.5,9.5,38.5,179.5,1000]},"keno":{"laag-1":[0.5,2.4],"laag-2":[0.5,1.3,3.5],"laag-3":[0,1.1,2.9,7.5],"laag-4":[0,0.7,2.1,5,13],"laag-5":[0,0.5,1.4,3.5,9.5,24],"laag-6":[0,0,1,3.5,7.5,19,52],"laag-7":[0,0,0.8,2.1,5.5,14,37,95],"laag-8":[0,0,0.5,1.5,4,10,26,68,180],"laag-9":[0,0,0.4,1.1,2.8,7.5,19,50,130,330],"laag-10":[0,0,0.3,0.8,2.1,5.5,14,37,96,250,650],"midden-1":[0,4],"midden-2":[0,1.6,6.5],"midden-3":[0,0,5.5,19.5],"midden-4":[0,0,2.6,9,33],"midden-5":[0,0,1.4,5,18,65],"midden-6":[0,0,0,4,14.5,53,190],"midden-7":[0,0,0,2.3,8,29,110,380],"midden-8":[0,0,0,1.3,5,17.5,63,230,820],"midden-9":[0,0,0,0,4,14,51,180,660,2000],"midden-10":[0,0,0,0,2.3,8.5,31,110,400,1420,2000],"hoog-1":[0,4],"hoog-2":[0,1.4,7.5],"hoog-3":[0,0,5,26],"hoog-4":[0,0,2.1,10.5,55],"hoog-5":[0,0,0,7,37,190],"hoog-6":[0,0,0,3,16.5,85,440],"hoog-7":[0,0,0,0,11.5,59,310,1600],"hoog-8":[0,0,0,0,5,29,150,760,2000],"hoog-9":[0,0,0,0,0,21,110,560,2000,2000],"hoog-10":[0,0,0,0,0,10,53,280,1430,2000,2000]}}'::jsonb $$;

-- The versions from when there was a largest bet.
drop function if exists public.huis__log(uuid, text, integer, integer, jsonb, integer, text);
drop function if exists public.huis__pay(integer, double precision);
drop function if exists public.huis__move(uuid, integer, uuid);
drop function if exists public.huis__end(public.huis_games, integer, integer, jsonb);
drop function if exists public.huis_play(text, integer, jsonb);
drop function if exists public.huis_bet(uuid, integer, text, numeric);
drop function if exists public.huis_rain_join();
do $$ begin
  if exists (select 1 from pg_proc where oid = to_regprocedure('public.huis__credits(uuid)') and prorettype = 'integer'::regtype) then drop function public.huis__credits(uuid); end if;
end $$;

/* Telling everybody ----------------------------------------------------------------------- */
create or replace function public.huis__face(p_user uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('user', p.id, 'name', p.username, 'face', p.avatar_url, 'position', p.avatar_position, 'level', coalesce((select public.kist__level(w.wager) from public.kist_wallets w where w.user_id = p.id), 0))
  from public.profiles p where p.id = p_user
$$;
create or replace function public.huis__tell(p_event text, p_what jsonb) returns void
language plpgsql volatile set search_path = '' as $$ begin perform realtime.send(p_what, p_event, 'huis', true); end $$;
create or replace function public.huis__line(b public.huis_bets) returns jsonb
language sql stable set search_path = '' as $$
  select public.huis__face(b.user_id) || jsonb_build_object('id', b.id, 'kind', b.kind, 'bet', b.bet, 'pay', b.pay, 'info', b.info, 'at', extract(epoch from b.at) * 1000)
$$;
-- A finished bet: counts for the level and goes into the list everybody sees.
create or replace function public.huis__log(p_user uuid, p_kind text, p_bet bigint, p_pay bigint, p_info jsonb, p_nonce integer, p_hash text) returns bigint
language plpgsql volatile set search_path = '' as $$
declare b public.huis_bets;
begin
  insert into public.huis_bets (user_id, kind, bet, pay, info, nonce, hash) values (p_user, p_kind, p_bet, p_pay, p_info, p_nonce, p_hash) returning * into b;
  update public.kist_wallets set wager = wager + p_bet where user_id = p_user;
  perform public.huis__tell('bet', public.huis__line(b));
  if b.id % 200 = 0 then delete from public.huis_bets where at < now() - interval '14 days'; end if;
  return b.id;
end $$;
create or replace function public.huis__pay(p_bet bigint, p_times double precision) returns bigint
language sql immutable set search_path = '' as $$ select least(9000000000000000, floor(p_bet * p_times + 0.000001))::bigint $$;

/* Rules ------------------------------------------------------------------------------------- */
-- k different places out of n, one number per place.
create or replace function public.huis__places(f double precision[], p_from integer, n integer, k integer) returns integer[]
language plpgsql immutable set search_path = '' as $$
declare pool integer[] := array(select generate_series(0, n - 1)); got integer[] := '{}'; j integer;
begin
  for i in 0..k - 1 loop
    j := floor(f[p_from + i] * (n - i))::int + 1;
    got := got || pool[j]; pool := pool[1:j - 1] || pool[j + 1:];
  end loop;
  return got;
end $$;
-- The tower: tiles per row and how many of them are bad.
create or replace function public.huis__tower(p_level text) returns integer[]
language sql immutable set search_path = '' as $$ select case p_level when 'makkelijk' then '{4,1}'::int[] when 'gewoon' then '{3,1}' when 'moeilijk' then '{2,1}' when 'expert' then '{3,2}' when 'meester' then '{4,3}' end $$;
create or replace function public.huis__times(p_kind text, p_state jsonb) returns double precision
language plpgsql immutable set search_path = '' as $$
declare r double precision; t integer[]; k integer := jsonb_array_length(p_state->'picks');
begin
  if k = 0 then return 1; end if;
  if p_kind = 'toren' then t := public.huis__tower(p_state->>'level'); r := 0.98 * power(t[1]::float8 / (t[1] - t[2]), k);
  else r := 0.985; for i in 0..k - 1 loop r := r * (25 - i) / (25 - i - (p_state->>'mines')::int); end loop; end if;
  return floor(r * 100 + 0.000001) / 100;
end $$;
-- Blackjack: the value of a hand. Card 0 to 51; rank = card % 13, 0 is an ace.
create or replace function public.huis__hand(p_cards jsonb) returns integer
language plpgsql immutable set search_path = '' as $$
declare sum integer := 0; aces integer := 0; r integer;
begin
  for r in select c::int % 13 from jsonb_array_elements_text(p_cards) c loop sum := sum + least(r + 1, 10); if r = 0 then aces := aces + 1; end if; end loop;
  return case when aces > 0 and sum + 10 <= 21 then sum + 10 else sum end;
end $$;
-- What the player may see of a running game.
create or replace function public.huis__view(g public.huis_games) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('kind', g.kind, 'bet', g.bet, 'nonce', g.nonce, 'hash', g.hash, 'running', true) || case g.kind
    when 'blackjack' then jsonb_build_object('hands', g.state->'hands', 'at', g.state->'at', 'dealer', jsonb_build_array(g.state->'dealer'->0))
    else (g.state - 'hide') || jsonb_build_object('times', public.huis__times(g.kind, g.state)) end
$$;
create or replace function public.huis__move(p_user uuid, p_amount bigint, p_id uuid) returns void
language sql volatile set search_path = '' as $$ select public.kist__book(p_user, p_amount, 'huis', p_id || ':' || gen_random_uuid()) where p_amount <> 0 $$;
create or replace function public.huis__credits(p_user uuid) returns bigint
language sql stable set search_path = '' as $$ select credits from public.kist_wallets where user_id = p_user $$;

-- The end of a game with several moves: pays, writes it down, and shows what was hidden.
create or replace function public.huis__end(g public.huis_games, p_bet bigint, p_pay bigint, p_info jsonb) returns jsonb
language plpgsql volatile set search_path = '' as $$
begin
  delete from public.huis_games where user_id = g.user_id and kind = g.kind;
  perform public.huis__move(g.user_id, p_pay, g.id);
  perform public.huis__log(g.user_id, g.kind, p_bet, p_pay, p_info, g.nonce, g.hash);
  return public.huis__view(g) || jsonb_build_object('running', false, 'bet', p_bet, 'pay', p_pay, 'credits', public.huis__credits(g.user_id)) || case when g.kind = 'blackjack' then jsonb_build_object('dealer', g.state->'dealer') else jsonb_build_object('hide', g.state->'hide') end;
end $$;

-- Hands that are ready are skipped; after the last one the dealer draws to 17.
create or replace function public.huis__deal(g public.huis_games) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare st jsonb := g.state; at integer := (st->>'at')::int; n integer := (st->>'n')::int; hands jsonb := st->'hands'; dealer jsonb := st->'dealer'; h jsonb; v bigint; d integer; bet bigint := 0; pay bigint := 0; natural21 boolean; dealer21 boolean;
begin
  while at < jsonb_array_length(hands) and ((hands->at->>'done')::boolean or public.huis__hand(hands->at->'c') >= 21) loop at := at + 1; end loop;
  dealer21 := jsonb_array_length(dealer) = 2 and public.huis__hand(dealer) = 21;
  if at < jsonb_array_length(hands) and not dealer21 then
    g.state := st || jsonb_build_object('at', at);
    update public.huis_games set state = g.state where user_id = g.user_id and kind = g.kind;
    return public.huis__view(g) || jsonb_build_object('credits', public.huis__credits(g.user_id));
  end if;
  natural21 := jsonb_array_length(hands) = 1 and jsonb_array_length(hands->0->'c') = 2 and public.huis__hand(hands->0->'c') = 21;
  if not natural21 and exists (select 1 from jsonb_array_elements(hands) x where public.huis__hand(x->'c') <= 21) then
    while public.huis__hand(dealer) < 17 loop dealer := dealer || (st->'deck'->n); n := n + 1; end loop;
  end if;
  d := public.huis__hand(dealer);
  for i in 0..jsonb_array_length(hands) - 1 loop
    h := hands->i; v := public.huis__hand(h->'c'); bet := bet + (h->>'bet')::bigint;
    v := case when v > 21 then 0 when natural21 and not dealer21 then floor((h->>'bet')::bigint * 2.5)::bigint when natural21 then (h->>'bet')::bigint when dealer21 then 0
      when d > 21 or v > d then (h->>'bet')::bigint * 2 when v = d then (h->>'bet')::bigint else 0 end;
    pay := pay + v; hands := jsonb_set(hands, array[i::text, 'pay'], to_jsonb(v));
  end loop;
  g.state := st || jsonb_build_object('at', at, 'n', n, 'hands', hands, 'dealer', dealer);
  return public.huis__end(g, bet, pay, '{}');
end $$;

/* Playing alone -------------------------------------------------------------------------------- */
create or replace function public.huis_play(p_kind text, p_bet bigint, p_opt jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; s public.kist_seeds; hash text; f double precision[]; bet bigint := p_bet; pay bigint; times double precision; info jsonb; more jsonb; g public.huis_games; t integer[]; picks integer[]; got integer[]; n integer; k integer; target public.kist_items; own public.kist_items; chance double precision;
begin
  p_opt := coalesce(p_opt, '{}');
  if p_kind is null or p_kind not in ('plinko', 'keno', 'upgrade', 'toren', 'mijnen', 'blackjack') then return jsonb_build_object('error', 'invalid'); end if;
  -- Upgrading can also be done with a thing you have.
  if p_kind = 'upgrade' and p_opt ? 'item' then select * into own from public.kist_items where id = p_opt->>'item'; bet := own.value; end if;
  if bet is null or bet < 1 or bet > 9000000000000000 then return jsonb_build_object('error', 'invalid'); end if;
  if p_kind = 'plinko' then
    n := case when p_opt->>'rows' in ('8', '12', '16') then (p_opt->>'rows')::int end;
    if n is null or not coalesce(public.huis__tables()->'plinko' ? ((p_opt->>'risk') || '-' || n), false) then return jsonb_build_object('error', 'invalid'); end if;
  elsif p_kind = 'keno' then
    if jsonb_typeof(p_opt->'picks') is distinct from 'array' or exists (select 1 from jsonb_array_elements_text(p_opt->'picks') x where x !~ '^[0-9]{1,2}$') then return jsonb_build_object('error', 'invalid'); end if;
    select array_agg(distinct x::int) into picks from jsonb_array_elements_text(p_opt->'picks') x where x::int between 1 and 40;
    n := coalesce(cardinality(picks), 0);
    if n not between 1 and 10 or n <> jsonb_array_length(p_opt->'picks') or not coalesce(public.huis__tables()->'keno' ? ((p_opt->>'risk') || '-' || n), false) then return jsonb_build_object('error', 'invalid'); end if;
  elsif p_kind = 'toren' then
    t := public.huis__tower(p_opt->>'level'); if t is null then return jsonb_build_object('error', 'invalid'); end if;
  elsif p_kind = 'mijnen' then
    k := case when p_opt->>'mines' ~ '^[0-9]{1,2}$' then (p_opt->>'mines')::int end; if k is null or k not between 1 and 24 then return jsonb_build_object('error', 'invalid'); end if;
  elsif p_kind = 'upgrade' then
    select * into target from public.kist_items where id = p_opt->>'target';
    chance := least(0.9, 0.95 * bet / target.value);
    if target.id is null or target.value <= bet or chance < 0.0001 then return jsonb_build_object('error', 'invalid'); end if;
  end if;

  w := public.kist__wallet(me);
  if own.id is null and w.credits < bet then return jsonb_build_object('error', 'poor'); end if;
  if p_kind in ('toren', 'mijnen', 'blackjack') then
    select * into g from public.huis_games where user_id = me and kind = p_kind;
    if g.id is not null then return public.huis__view(g) || jsonb_build_object('error', 'running', 'credits', w.credits); end if;
  end if;
  if own.id is not null and not public.kist__lose(me, own.id, 1) then return jsonb_build_object('error', 'not_yours'); end if;
  s := public.kist__next(me); hash := public.kist__hash(s.server);

  if p_kind in ('toren', 'mijnen', 'blackjack') then
    g.user_id := me; g.kind := p_kind; g.id := gen_random_uuid(); g.bet := bet; g.nonce := s.nonce; g.hash := hash;
    if p_kind = 'toren' then
      f := public.kist__draw(s.server, s.client, s.nonce, 9 * t[2]);
      g.state := jsonb_build_object('level', p_opt->>'level', 'picks', '[]'::jsonb, 'hide', (select jsonb_agg(to_jsonb(public.huis__places(f, 1 + r * t[2], t[1], t[2])) order by r) from generate_series(0, 8) r));
    elsif p_kind = 'mijnen' then
      g.state := jsonb_build_object('mines', k, 'picks', '[]'::jsonb, 'hide', to_jsonb(public.huis__places(public.kist__draw(s.server, s.client, s.nonce, k), 1, 25, k)));
    else
      g.state := jsonb_build_object('deck', (select jsonb_agg(floor(x * 52)::int order by o) from unnest(public.kist__draw(s.server, s.client, s.nonce, 52)) with ordinality q(x, o)));
      -- Player, dealer, player, dealer.
      g.state := g.state || jsonb_build_object('n', 4, 'at', 0, 'dealer', jsonb_build_array(g.state->'deck'->1, g.state->'deck'->3),
        'hands', jsonb_build_array(jsonb_build_object('c', jsonb_build_array(g.state->'deck'->0, g.state->'deck'->2), 'bet', bet, 'done', false)));
    end if;
    insert into public.huis_games (user_id, kind, id, bet, state, nonce, hash) values (me, p_kind, g.id, bet, g.state, s.nonce, hash);
    perform public.huis__move(me, -bet, g.id);
    if p_kind = 'blackjack' then return public.huis__deal(g); end if;
    return public.huis__view(g) || jsonb_build_object('credits', w.credits - bet);
  end if;

  if p_kind = 'plinko' then
    f := public.kist__draw(s.server, s.client, s.nonce, n);
    select count(*) into k from unnest(f) x where x >= 0.5;
    times := (public.huis__tables()->'plinko'->((p_opt->>'risk') || '-' || n)->>k)::float8;
    info := jsonb_build_object('risk', p_opt->>'risk', 'rows', n);
    more := jsonb_build_object('path', (select jsonb_agg(case when x >= 0.5 then 1 else 0 end order by o) from unnest(f) with ordinality q(x, o)), 'slot', k);
  elsif p_kind = 'keno' then
    got := (select array_agg(x + 1 order by o) from unnest(public.huis__places(public.kist__draw(s.server, s.client, s.nonce, 10), 1, 40, 10)) with ordinality q(x, o));
    select count(*) into k from unnest(got) x where x = any(picks);
    times := (public.huis__tables()->'keno'->((p_opt->>'risk') || '-' || n)->>k)::float8;
    info := jsonb_build_object('risk', p_opt->>'risk', 'picks', to_jsonb(picks)); more := jsonb_build_object('draw', to_jsonb(got), 'hits', k);
  else
    f := public.kist__draw(s.server, s.client, s.nonce, 1);
    info := jsonb_build_object('target', target.id, 'item', own.id);
    more := jsonb_build_object('roll', f[1], 'chance', chance, 'won', f[1] < chance);
    if f[1] < chance then perform public.kist__gain(me, target.id); end if;
    -- The prize is a thing, so no credits come back.
    if own.id is null then perform public.huis__move(me, -bet, gen_random_uuid()); end if;
    pay := case when f[1] < chance then target.value else 0 end;
    perform public.huis__log(me, 'upgrade', bet, pay, info, s.nonce, hash);
    return info || more || jsonb_build_object('bet', bet, 'pay', pay, 'nonce', s.nonce, 'hash', hash, 'credits', public.huis__credits(me));
  end if;
  pay := public.huis__pay(bet, times);
  perform public.huis__move(me, pay - bet, gen_random_uuid());
  perform public.huis__log(me, p_kind, bet, pay, info, s.nonce, hash);
  return info || more || jsonb_build_object('times', times, 'bet', bet, 'pay', pay, 'nonce', s.nonce, 'hash', hash, 'credits', w.credits + pay - bet);
end $$;

-- The next move in a running game: { pick: n } in the tower and the mines, { out: true } to
-- stop there; { act: hit, stand, double or split } in blackjack.
create or replace function public.huis_move(p_kind text, p_move jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets := public.kist__wallet(me); g public.huis_games; pick integer; k integer; t integer[]; times double precision; info jsonb; hand jsonb; at integer; act text := p_move->>'act'; n integer; hands jsonb; bet bigint;
begin
  select * into g from public.huis_games where user_id = me and kind = p_kind for update;
  if g.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if p_kind = 'blackjack' then
    at := (g.state->>'at')::int; n := (g.state->>'n')::int; hands := g.state->'hands'; hand := hands->at; bet := (hand->>'bet')::bigint;
    if act = 'hit' then hand := jsonb_set(hand, '{c}', (hand->'c') || (g.state->'deck'->n)); n := n + 1;
    elsif act = 'stand' then hand := hand || '{"done":true}';
    elsif act = 'double' and jsonb_array_length(hand->'c') = 2 then
      if w.credits < bet then return jsonb_build_object('error', 'poor'); end if;
      perform public.huis__move(me, -bet, g.id);
      hand := jsonb_build_object('c', (hand->'c') || (g.state->'deck'->n), 'bet', bet * 2, 'done', true); n := n + 1;
    elsif act = 'split' and jsonb_array_length(hand->'c') = 2 and jsonb_array_length(hands) < 4 and least((hand->'c'->>0)::int % 13, 9) = least((hand->'c'->>1)::int % 13, 9) then
      if w.credits < bet then return jsonb_build_object('error', 'poor'); end if;
      perform public.huis__move(me, -bet, g.id);
      hands := jsonb_insert(hands, array[at::text], jsonb_build_object('c', jsonb_build_array(hand->'c'->1, g.state->'deck'->(n + 1)), 'bet', bet, 'done', false), true);
      hand := jsonb_build_object('c', jsonb_build_array(hand->'c'->0, g.state->'deck'->n), 'bet', bet, 'done', false); n := n + 2;
    else return jsonb_build_object('error', 'invalid'); end if;
    g.state := g.state || jsonb_build_object('n', n, 'hands', jsonb_set(hands, array[at::text], hand));
    return public.huis__deal(g);
  end if;

  k := jsonb_array_length(g.state->'picks');
  info := case p_kind when 'toren' then jsonb_build_object('level', g.state->'level') else jsonb_build_object('mines', g.state->'mines') end;
  if p_move->>'out' = 'true' then
    if k = 0 then return jsonb_build_object('error', 'invalid'); end if;
    times := public.huis__times(p_kind, g.state);
    return public.huis__end(g, g.bet, public.huis__pay(g.bet, times), info || jsonb_build_object('times', times));
  end if;
  pick := case when p_move->>'pick' ~ '^[0-9]{1,2}$' then (p_move->>'pick')::int end;
  t := public.huis__tower(g.state->>'level');
  if pick is null or pick >= (case p_kind when 'toren' then t[1] else 25 end) or (p_kind = 'mijnen' and g.state->'picks' @> to_jsonb(pick)) then return jsonb_build_object('error', 'invalid'); end if;
  if (case p_kind when 'toren' then g.state->'hide'->k @> to_jsonb(pick) else g.state->'hide' @> to_jsonb(pick) end) then
    return public.huis__end(g, g.bet, 0, info || '{"times":0}') || jsonb_build_object('hit', pick);
  end if;
  g.state := jsonb_set(g.state, '{picks}', (g.state->'picks') || to_jsonb(pick));
  if k + 1 = (case p_kind when 'toren' then 9 else 25 - (g.state->>'mines')::int end) then
    times := public.huis__times(p_kind, g.state);
    return public.huis__end(g, g.bet, public.huis__pay(g.bet, times), info || jsonb_build_object('times', times)) || '{"top":true}';
  end if;
  update public.huis_games set state = g.state where user_id = me and kind = p_kind;
  return public.huis__view(g) || jsonb_build_object('credits', w.credits);
end $$;

/* Playing together: crash and the wheel --------------------------------------------------------- */
-- There is no program running on the server. Whoever looks moves the clock on: a round that is
-- over is settled, and the next one is made. Nobody looking means nothing happens.
-- Crash: after t seconds it stands at e^(t/10). The wheel: 0 is gold, 1 to 7 red, 8 to 14 white.
create or replace function public.huis__tick(p_kind text) returns void
language plpgsql volatile set search_path = '' as $$
declare r public.huis_rounds; s record; f double precision; secret text; made uuid; times numeric; color text; wait interval := case p_kind when 'crash' then interval '9 seconds' else interval '14 seconds' end;
begin
  if not pg_try_advisory_xact_lock(hashtext('huis:' || p_kind)) then return; end if;
  select * into r from public.huis_rounds where kind = p_kind order by n desc limit 1 for update;
  if r.id is null or (r.done and now() >= r.ends_at + interval '4 seconds') then
    secret := public.kist__secret(); made := gen_random_uuid(); f := (public.kist__draw(secret, made::text, 0, 1))[1];
    times := case p_kind when 'crash' then least(5000, greatest(1, floor(99 / (1 - f)) / 100)) else floor(f * 15) end;
    insert into public.huis_rounds (id, kind, server, result, starts_at, ends_at)
      values (made, p_kind, secret, times, now() + wait, now() + wait + case p_kind when 'crash' then make_interval(secs => ln(times::float8) * 10) else interval '6 seconds' end) returning * into r;
    if r.n % 50 = 0 then delete from public.huis_rounds where done and ends_at < now() - interval '3 days'; end if;
    perform public.huis__tell('round', jsonb_build_object('kind', p_kind, 'id', r.id));
  elsif not r.done and now() >= r.ends_at then
    update public.huis_rounds set done = true where id = r.id;
    color := case when r.result = 0 then 'goud' when r.result <= 7 then 'rood' else 'wit' end;
    for s in select * from public.huis_stakes where round_id = r.id and out_at is null order by user_id, pick loop
      times := case when p_kind = 'crash' then case when s.auto <= r.result then s.auto else 0 end when s.pick = color then case color when 'goud' then 14 else 2 end else 0 end;
      s.pay := public.huis__pay(s.bet, times::float8);
      update public.huis_stakes set out_at = times, pay = s.pay where round_id = r.id and user_id = s.user_id and pick = s.pick;
      if s.pay > 0 then perform public.kist__book(s.user_id, s.pay, 'huis', r.id || ':' || s.pick || ':uit'); end if;
      perform public.huis__log(s.user_id, p_kind, s.bet, s.pay, jsonb_strip_nulls(jsonb_build_object('times', times, 'pick', nullif(s.pick, ''), 'auto', s.auto)), null, null);
    end loop;
    perform public.huis__tell('round', jsonb_build_object('kind', p_kind, 'id', r.id, 'result', r.result, 'over', true));
  end if;
end $$;
create or replace function public.huis__round(p_kind text) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('kind', r.kind, 'id', r.id, 'n', r.n, 'hash', public.kist__hash(r.server), 'starts', extract(epoch from r.starts_at) * 1000, 'now', extract(epoch from now()) * 1000, 'over', r.done,
    'result', case when r.done or (p_kind = 'rad' and now() >= r.starts_at) then r.result end, 'seed', case when r.done then r.server end, 'next', extract(epoch from r.ends_at + interval '4 seconds') * 1000 * nullif(r.done::int, 0),
    'stakes', coalesce((select jsonb_agg(public.huis__face(s.user_id) || jsonb_build_object('bet', s.bet, 'pick', s.pick, 'auto', s.auto, 'out', s.out_at, 'pay', s.pay) order by s.bet desc) from public.huis_stakes s where s.round_id = r.id), '[]'),
    'past', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'n', x.n, 'result', x.result, 'seed', x.server) order by x.n desc) from (select * from public.huis_rounds where kind = p_kind and done order by n desc limit 18) x), '[]'))
  from public.huis_rounds r where r.kind = p_kind order by r.n desc limit 1
$$;
create or replace function public.huis_round(p_kind text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me();
begin
  if p_kind is null or p_kind not in ('crash', 'rad') then return jsonb_build_object('error', 'invalid'); end if;
  perform public.huis__tick(p_kind);
  return public.huis__round(p_kind) || jsonb_build_object('credits', public.huis__credits(me));
end $$;
create or replace function public.huis_bet(p_round uuid, p_bet bigint, p_pick text default '', p_auto numeric default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.huis_rounds; w public.kist_wallets;
begin
  select * into r from public.huis_rounds where id = p_round for share;
  if r.id is null or p_bet is null or p_bet < 1 or p_pick is null or (r.kind = 'crash' and (p_pick <> '' or p_auto < 1.01)) or (r.kind = 'rad' and (p_pick not in ('rood', 'wit', 'goud') or p_auto is not null)) then return jsonb_build_object('error', 'invalid'); end if;
  if clock_timestamp() >= r.starts_at then return jsonb_build_object('error', 'too_late'); end if;
  w := public.kist__wallet(me);
  if w.credits < p_bet then return jsonb_build_object('error', 'poor'); end if;
  if r.kind = 'crash' then
    insert into public.huis_stakes (round_id, user_id, bet, auto) values (r.id, me, p_bet, floor(least(p_auto, 5000) * 100) / 100) on conflict do nothing;
    if not found then return jsonb_build_object('error', 'already'); end if;
  else
    insert into public.huis_stakes as s (round_id, user_id, bet, pick) values (r.id, me, p_bet, p_pick) on conflict (round_id, user_id, pick) do update set bet = s.bet + excluded.bet;
  end if;
  perform public.huis__move(me, -p_bet, r.id);
  perform public.huis__tell('round', jsonb_build_object('kind', r.kind, 'id', r.id, 'stakes', public.huis__round(r.kind)->'stakes'));
  return public.huis__round(r.kind) || jsonb_build_object('credits', w.credits - p_bet);
end $$;
-- Out of the crash. p_at is what stood on the screen; a second of delay is allowed for it.
create or replace function public.huis_out(p_round uuid, p_at numeric default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.huis_rounds; s public.huis_stakes; t double precision; top double precision; low double precision; at numeric; won bigint;
begin
  select * into r from public.huis_rounds where id = p_round and kind = 'crash' for share;
  select * into s from public.huis_stakes where round_id = r.id and user_id = me for update;
  t := extract(epoch from clock_timestamp() - r.starts_at);
  if s.user_id is null or s.out_at is not null or r.done or t < 0 or clock_timestamp() >= r.ends_at then return jsonb_build_object('error', 'too_late'); end if;
  top := exp(t / 10); low := exp(greatest(0, t - 1) / 10);
  at := floor(case when p_at between low and top then p_at::float8 else top end * 100 + 0.000001) / 100;
  at := greatest(1, least(at, s.auto));
  won := public.huis__pay(s.bet, at::float8);
  update public.huis_stakes set out_at = at, pay = won where round_id = r.id and user_id = me;
  perform public.huis__move(me, won, r.id);
  perform public.huis__log(me, 'crash', s.bet, won, jsonb_strip_nulls(jsonb_build_object('times', at, 'auto', s.auto)), null, null);
  perform public.huis__tell('round', jsonb_build_object('kind', 'crash', 'id', r.id, 'stakes', public.huis__round('crash')->'stakes'));
  return jsonb_build_object('at', at, 'pay', won, 'credits', public.huis__credits(me));
end $$;

/* Rain ------------------------------------------------------------------------------------------- */
create or replace function public.huis__half() returns timestamptz
language sql stable set search_path = '' as $$ select date_bin('30 minutes', now(), '2000-01-01 00:00+00') + interval '30 minutes' $$;
-- Your share: five for being there, two per level, and more for what you staked this week.
create or replace function public.huis__weight(p_user uuid) returns integer
language sql stable set search_path = '' as $$
  select 5 + 2 * public.kist__level(coalesce((select wager from public.kist_wallets where user_id = p_user), 0)) + least(50, floor(sqrt(
    coalesce((select sum(bet) from public.huis_bets where user_id = p_user and at > now() - interval '7 days'), 0) + coalesce((select -sum(amount) from public.kist_ledger where user_id = p_user and why in ('box', 'battle') and amount < 0 and at > now() - interval '7 days'), 0)) / 5))::int
$$;
create or replace function public.huis__rain_tick() returns void
language plpgsql volatile set search_path = '' as $$
declare r public.huis_rain; total bigint; p record; won bigint; list jsonb := '[]';
begin
  perform pg_advisory_xact_lock(hashtext('huis:rain'));
  select * into r from public.huis_rain where not done order by id desc limit 1 for update;
  if r.id is null then insert into public.huis_rain (starts_at, ends_at) values (public.huis__half(), public.huis__half() + interval '2 minutes'); return; end if;
  if now() < r.ends_at then return; end if;
  select sum(weight) into total from public.huis_rain_in where rain_id = r.id;
  -- Nobody there: the pot is washed away, and the next one starts from the beginning.
  if total is null then
    update public.huis_rain set done = true where id = r.id;
    insert into public.huis_rain (starts_at, ends_at) values (public.huis__half(), public.huis__half() + interval '2 minutes');
    perform public.huis__tell('rain', jsonb_build_object('dry', r.pot));
    return;
  end if;
  for p in select * from public.huis_rain_in where rain_id = r.id order by user_id loop
    won := floor(r.pot::numeric * p.weight / total)::bigint;
    update public.huis_rain_in set got = won where rain_id = r.id and user_id = p.user_id;
    if won > 0 then perform public.kist__book(p.user_id, won, 'rain', r.id::text); end if;
    list := list || jsonb_build_array(public.huis__face(p.user_id) || jsonb_build_object('got', won));
  end loop;
  update public.huis_rain set done = true where id = r.id;
  insert into public.huis_rain (starts_at, ends_at) values (public.huis__half(), public.huis__half() + interval '2 minutes');
  delete from public.huis_rain where done and ends_at < now() - interval '14 days';
  perform public.huis__tell('rain', jsonb_build_object('shared', r.pot, 'people', list));
end $$;
create or replace function public.huis__rain(p_user uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'pot', r.pot, 'starts', extract(epoch from r.starts_at) * 1000, 'ends', extract(epoch from r.ends_at) * 1000, 'now', extract(epoch from now()) * 1000,
    'people', (select count(*) from public.huis_rain_in where rain_id = r.id), 'joined', exists (select 1 from public.huis_rain_in where rain_id = r.id and user_id = p_user), 'weight', public.huis__weight(p_user),
    'last', (select jsonb_build_object('id', x.id, 'pot', x.pot, 'got', (select got from public.huis_rain_in where rain_id = x.id and user_id = p_user), 'people', (select count(*) from public.huis_rain_in where rain_id = x.id)) from public.huis_rain x where x.done order by x.id desc limit 1))
  from public.huis_rain r where not r.done order by r.id desc limit 1
$$;
create or replace function public.huis_rain() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me();
begin perform public.huis__rain_tick(); return public.huis__rain(me); end $$;
-- Characters as pen strokes on a grid of 4 by 6, crooked, shuffled and with two loose strokes among them.
-- What goes to the browser are only these strokes, never the characters.
create or replace function public.huis__scrawl(p_text text) returns jsonb
language sql volatile set search_path = '' as $$
  with glyph as (select '{"2":[[[0,1],[1,0],[3,0],[4,1],[4,2],[0,6],[4,6]]],"3":[[[0,0],[4,0],[2,2],[4,3],[4,5],[3,6],[0,6]]],"4":[[[3,6],[3,0],[0,4],[4,4]]],"6":[[[4,0],[1,1],[0,3],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3],[0,3]]],"7":[[[0,0],[4,0],[1,6]],[[1,3],[3,3]]],"9":[[[4,2],[3,3],[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,3],[2,6]]],"A":[[[0,6],[2,0],[4,6]],[[1,4],[3,4]]],"C":[[[4,1],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5]]],"E":[[[4,0],[0,0],[0,6],[4,6]],[[0,3],[3,3]]],"H":[[[0,0],[0,6]],[[4,0],[4,6]],[[0,3],[4,3]]],"K":[[[0,0],[0,6]],[[4,0],[0,3],[4,6]]],"L":[[[0,0],[0,6],[4,6]]],"M":[[[0,6],[0,0],[2,3],[4,0],[4,6]]],"P":[[[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]]],"R":[[[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]],[[2,3],[4,6]]],"T":[[[0,0],[4,0]],[[2,0],[2,6]]],"X":[[[0,0],[4,6]],[[4,0],[0,6]]],"Y":[[[0,0],[2,3],[4,0]],[[2,3],[2,6]]]}'::jsonb g),
  place as materialized (select i, substr(p_text, i, 1) c, (random() - 0.5) * 0.44 turn, 5.2 + random() * 1.4 size, (random() - 0.5) * 8 up from generate_series(1, length(p_text)) i),
  stroke as (select p.*, l.line, random() o from place p, glyph, lateral jsonb_array_elements(glyph.g->p.c) l(line)),
  drawn as (
    select o, (select jsonb_agg(jsonb_build_array(
        round((38 * i - 16 + ((q.p->>0)::float8 - 2 + (random() - 0.5) * 0.5) * size * cos(turn) - ((q.p->>1)::float8 - 3) * size * sin(turn))::numeric, 1),
        round((32 + up + ((q.p->>0)::float8 - 2) * size * sin(turn) + ((q.p->>1)::float8 - 3 + (random() - 0.5) * 0.5) * size * cos(turn))::numeric, 1)) order by q.n) from jsonb_array_elements(line) with ordinality q(p, n)) line
    from stroke
    union all
    select random(), jsonb_build_array(jsonb_build_array(x, y), jsonb_build_array(round((x + 18 + random() * 14)::numeric, 1), round((y + (random() - 0.5) * 16)::numeric, 1)))
    from (select round((4 + 76 * (n - 1) + random() * 40)::numeric, 1) x, round((case when random() < 0.5 then 6 + random() * 8 else 50 + random() * 8 end)::numeric, 1) y from generate_series(1, 2) n) z)
  select jsonb_agg(line order by o) from drawn
$$;
-- A question for the rain that falls now: four characters to read, or a sum for who would rather.
create or replace function public.huis_rain_ask(p_sum boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.huis_rain; code text; a integer; b integer; n integer;
begin
  perform public.huis__rain_tick();
  select * into r from public.huis_rain where not done order by id desc limit 1;
  if now() < r.starts_at or now() >= r.ends_at then return jsonb_build_object('error', 'too_late'); end if;
  if exists (select 1 from public.huis_rain_in where rain_id = r.id and user_id = me) then return public.huis__rain(me); end if;
  if p_sum then a := 11 + public.kist__roll(39); b := 2 + public.kist__roll(8); code := (a + b)::text;
  else select string_agg(substr('234679ACEHKLMPRTXY', 1 + public.kist__roll(18)::int, 1), '') into code from generate_series(1, 4); end if;
  insert into public.huis_rain_ask as q (user_id, rain_id, answer) values (me, r.id, code)
    on conflict (user_id) do update set rain_id = excluded.rain_id, answer = excluded.answer, tries = case when q.rain_id = excluded.rain_id then q.tries + 1 else 1 end returning tries into n;
  if n > 12 then update public.huis_rain_ask set answer = '' where user_id = me; return jsonb_build_object('error', 'too_many'); end if;
  return case when p_sum then jsonb_build_object('sum', a || ' + ' || b) else jsonb_build_object('lines', public.huis__scrawl(code)) end;
end $$;
create or replace function public.huis_rain_join(p_answer text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); r public.huis_rain; said text := upper(regexp_replace(coalesce(p_answer, ''), '[^A-Za-z0-9]', '', 'g')); good text;
begin
  perform public.huis__rain_tick();
  select * into r from public.huis_rain where not done order by id desc limit 1;
  if now() < r.starts_at or now() >= r.ends_at then return jsonb_build_object('error', 'too_late'); end if;
  if not exists (select 1 from public.huis_rain_in where rain_id = r.id and user_id = me) then
    select answer into good from public.huis_rain_ask where user_id = me and rain_id = r.id for update;
    if good is null or good = '' or said = '' then return jsonb_build_object('error', 'ask'); end if;
    -- One try per question.
    update public.huis_rain_ask set answer = '' where user_id = me;
    if said <> good then return jsonb_build_object('error', 'wrong'); end if;
  end if;
  perform public.kist__wallet(me);
  insert into public.huis_rain_in (rain_id, user_id, weight) values (r.id, me, public.huis__weight(me)) on conflict do nothing;
  if found then perform public.huis__tell('rain', jsonb_build_object('changed', true)); end if;
  return public.huis__rain(me);
end $$;
create or replace function public.huis_rain_tip(p_amount integer, p_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets;
begin
  if p_amount is null or p_amount not between 1 and 1000000 or p_key is null then return jsonb_build_object('error', 'invalid'); end if;
  perform public.huis__rain_tick();
  w := public.kist__wallet(me);
  if w.credits < p_amount then return jsonb_build_object('error', 'poor'); end if;
  if public.kist__book(me, -p_amount, 'rain-tip', p_key::text) then
    update public.huis_rain set pot = pot + p_amount where not done;
    perform public.huis__tell('rain', jsonb_build_object('changed', true, 'tip', p_amount) || public.huis__face(me));
  end if;
  return public.huis__rain(me) || jsonb_build_object('credits', public.huis__credits(me));
end $$;
-- An admin makes it rain now, with something extra in the pot if they like.
create or replace function public.huis_rain_call(p_amount integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me();
begin
  if not public.archive_is_admin() then raise exception 'admins_only' using errcode = '42501'; end if;
  if p_amount is null or p_amount not between 0 and 100000 then return jsonb_build_object('error', 'invalid'); end if;
  perform public.huis__rain_tick();
  update public.huis_rain set pot = pot + p_amount, called = me, ends_at = case when starts_at <= now() then ends_at else now() + interval '2 minutes' end, starts_at = least(starts_at, now()) where not done;
  perform public.huis__tell('rain', jsonb_build_object('changed', true, 'called', true) || public.huis__face(me));
  return public.huis__rain(me);
end $$;

-- From one to another.
create or replace function public.huis_tip(p_to uuid, p_amount integer, p_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; them text; mine text := (select username from public.profiles where id = me);
begin
  select username into them from public.profiles where id = p_to;
  if them is null or p_to = me or p_amount is null or p_amount not between 1 and 1000000 or p_key is null then return jsonb_build_object('error', 'invalid'); end if;
  -- Always in the same order, so two people tipping each other cannot lock each other out.
  perform public.kist__wallet(least(me, p_to)); perform public.kist__wallet(greatest(me, p_to));
  w := public.kist__wallet(me);
  if w.credits < p_amount then return jsonb_build_object('error', 'poor'); end if;
  if public.kist__book(me, -p_amount, 'tip', p_key::text, jsonb_build_object('note', them)) then
    perform public.kist__book(p_to, p_amount, 'tip-in', p_key::text, jsonb_build_object('note', mine));
    perform public.huis__tell('tip', jsonb_build_object('from', me, 'by', mine, 'to', p_to, 'name', them, 'amount', p_amount));
  end if;
  return jsonb_build_object('credits', public.huis__credits(me), 'name', them);
end $$;

/* What the page shows ---------------------------------------------------------------------------- */
create or replace function public.huis_board() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets := public.kist__wallet(me); today timestamptz := public.kist__today()::timestamp at time zone 'Europe/Amsterdam';
begin
  perform public.huis__rain_tick();
  return jsonb_build_object('credits', w.credits, 'wager', w.wager, 'level', public.kist__level(w.wager), 'claimed', w.claimed, 'rain', public.huis__rain(me),
    'games', coalesce((select jsonb_object_agg(g.kind, public.huis__view(g)) from public.huis_games g where g.user_id = me), '{}'),
    'today', coalesce((select sum(pay - bet) from public.huis_bets where user_id = me and at >= today), 0),
    'feed', coalesce((select jsonb_agg(public.huis__line(b) order by b.id desc) from (select * from public.huis_bets order by id desc limit 24) b), '[]'),
    'mine', coalesce((select jsonb_agg(public.huis__line(b) || jsonb_build_object('nonce', b.nonce, 'hash', b.hash) order by b.id desc) from (select * from public.huis_bets where user_id = me order by id desc limit 24) b), '[]'),
    'top', coalesce((select jsonb_agg(public.huis__line(b) order by b.pay - b.bet desc) from (select * from public.huis_bets where at >= today and pay > bet order by pay - bet desc limit 8) b), '[]'),
    'ranks', coalesce((select jsonb_agg(public.huis__face(x.user_id) || jsonb_build_object('wager', x.wager) order by x.wager desc) from (select user_id, wager from public.kist_wallets where wager > 0 order by wager desc limit 8) x), '[]'));
end $$;
-- Who has which level, for the names in the chat.
create or replace function public.huis_levels() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(user_id, public.kist__level(wager)), '{}') from public.kist_wallets where wager >= 100 and public.duel__me() is not null
$$;

/* Realtime: "huis", for every member; only the database speaks ------------------------------------ */
drop policy if exists "Members watch the house" on realtime.messages;
create policy "Members watch the house" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) = 'huis' and (select auth.uid()) is not null);

/* Rights ------------------------------------------------------------------------------------------- */
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'huis\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    if f.proname not like 'huis\_\_%' then execute format('grant execute on function %s to authenticated', f.signature); end if;
  end loop;
end $$;

commit;
