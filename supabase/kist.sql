-- Het Archief: credits, boxes, clothes, daily rewards and box battles ("kist").
-- Run after games-kamers.sql and voetbal.sql; safe to run again.
--
-- Credits are play money. They cannot be bought, sold or paid out, and there is no code
-- here that could do so. Every draw happens in this file, with the database's
-- cryptographic random numbers; a browser only says "open" and is told what came out.
begin;

create table if not exists public.kist_items (
  id text primary key, slot text not null, rarity smallint not null check (rarity between 1 and 6), value integer not null check (value > 0)
);
-- odds: chance per rarity, in 100000ths. slots: what can be in it, null for everything.
create table if not exists public.kist_boxes (
  id text primary key, place smallint not null, price integer not null check (price > 0), odds integer[] not null, slots text[]
);
create table if not exists public.kist_wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  credits integer not null default 0 check (credits >= 0),
  streak integer not null default 0,
  daily_on date
);
-- Every credit that comes or goes. The same event can never count twice.
create table if not exists public.kist_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now(),
  amount integer not null,
  why text not null,
  ref text not null,
  more jsonb,
  unique (user_id, why, ref)
);
create index if not exists kist_ledger_recent on public.kist_ledger (user_id, at desc);
create table if not exists public.kist_inventory (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item text not null references public.kist_items(id),
  got_at timestamptz not null default now(),
  primary key (user_id, item)
);
create index if not exists kist_inventory_item on public.kist_inventory (item);
create table if not exists public.kist_outfits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  outfit jsonb not null default '{}'
);
create table if not exists public.kist_battles (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  is_private boolean not null default false,
  status text not null default 'lobby' check (status in ('lobby', 'done', 'gone')),
  host uuid not null references public.profiles(id) on delete cascade,
  sides smallint not null, size smallint not null,
  modes jsonb not null,
  boxes text[] not null,
  price integer not null,
  -- One place per player: side 1 first, then side 2, and so on. A bot has no user.
  users uuid[] not null, bots boolean[] not null,
  result jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz
);
create unique index if not exists kist_battles_code on public.kist_battles (code);
create index if not exists kist_battles_users on public.kist_battles using gin (users);
create index if not exists kist_battles_host on public.kist_battles (host);
create index if not exists kist_battles_status on public.kist_battles (status, created_at desc);

alter table public.kist_items enable row level security;
alter table public.kist_boxes enable row level security;
alter table public.kist_wallets enable row level security;
alter table public.kist_ledger enable row level security;
alter table public.kist_inventory enable row level security;
alter table public.kist_outfits enable row level security;
alter table public.kist_battles enable row level security;
revoke all on public.kist_items, public.kist_boxes, public.kist_wallets, public.kist_ledger, public.kist_inventory, public.kist_outfits, public.kist_battles from public, anon, authenticated;
-- What somebody wears is seen by everybody they play with. The rest only goes through functions.
grant select on public.kist_outfits to authenticated;
drop policy if exists "Members see outfits" on public.kist_outfits;
create policy "Members see outfits" on public.kist_outfits for select to authenticated using (true);

/* The catalogue: the same as js/games/cosmetica.js -------------------------------------- */
insert into public.kist_items (id, slot, rarity, value) values
  ('kit-rood', 'shirt', 1, 10),
  ('kit-blauw', 'shirt', 1, 11),
  ('kit-groen', 'shirt', 1, 12),
  ('kit-oranje', 'shirt', 1, 14),
  ('kit-strepen', 'shirt', 2, 38),
  ('kit-zebra', 'shirt', 2, 42),
  ('kit-hoepel', 'shirt', 2, 40),
  ('kit-baan', 'shirt', 2, 46),
  ('kit-helft', 'shirt', 2, 44),
  ('kit-sjerp', 'shirt', 3, 125),
  ('kit-kruis', 'shirt', 3, 130),
  ('kit-azuur', 'shirt', 3, 135),
  ('kit-mouw', 'shirt', 3, 120),
  ('kit-geo', 'shirt', 4, 430),
  ('kit-schaduw', 'shirt', 4, 450),
  ('kit-zonsop', 'shirt', 4, 470),
  ('kit-goudbies', 'shirt', 5, 1500),
  ('kit-wit-goud', 'shirt', 5, 1600),
  ('kit-kampioen', 'shirt', 6, 8000),
  ('schoen-zwart', 'schoenen', 1, 10),
  ('schoen-wit', 'schoenen', 1, 12),
  ('schoen-rood', 'schoenen', 1, 13),
  ('schoen-blauw', 'schoenen', 2, 40),
  ('schoen-geel', 'schoenen', 2, 44),
  ('schoen-mint', 'schoenen', 3, 130),
  ('schoen-roze', 'schoenen', 3, 140),
  ('schoen-chroom', 'schoenen', 4, 440),
  ('schoen-paars', 'schoenen', 4, 420),
  ('schoen-goud', 'schoenen', 5, 1450),
  ('schoen-zwartgoud', 'schoenen', 6, 7800),
  ('haar-kort', 'haar', 1, 10),
  ('haar-fade', 'haar', 1, 12),
  ('haar-kaal', 'haar', 1, 11),
  ('haar-krul', 'haar', 2, 40),
  ('haar-lang', 'haar', 2, 42),
  ('haar-knot', 'haar', 2, 45),
  ('haar-band', 'haar', 3, 125),
  ('haar-kuif', 'haar', 3, 130),
  ('haar-vlechten', 'haar', 4, 430),
  ('haar-hanenkam', 'haar', 4, 410),
  ('haar-platina', 'haar', 5, 1400),
  ('arm-polsband', 'armen', 1, 13),
  ('arm-zwart', 'armen', 1, 14),
  ('arm-wit', 'armen', 2, 38),
  ('arm-handschoen', 'armen', 2, 46),
  ('arm-aanvoerder', 'armen', 4, 480),
  ('arm-goud', 'armen', 5, 1500),
  ('plaat-rood', 'plaat', 1, 12),
  ('plaat-streep', 'plaat', 1, 14),
  ('plaat-hout', 'plaat', 2, 36),
  ('plaat-blok', 'plaat', 2, 40),
  ('plaat-friet', 'plaat', 3, 120),
  ('plaat-lat', 'plaat', 3, 135),
  ('plaat-neon', 'plaat', 4, 450),
  ('plaat-goud', 'plaat', 5, 1500),
  ('plaat-zwaard', 'plaat', 6, 7500),
  ('prop-rood', 'prop', 1, 12),
  ('prop-kaas', 'prop', 2, 44),
  ('prop-bal', 'prop', 2, 38),
  ('prop-oog', 'prop', 3, 145),
  ('prop-duif', 'prop', 3, 130),
  ('prop-ster', 'prop', 4, 460),
  ('prop-gehakt', 'prop', 4, 400),
  ('prop-zon', 'prop', 5, 1550),
  ('spoor-rood', 'spoor', 1, 14),
  ('spoor-inkt', 'spoor', 2, 42),
  ('spoor-vuur', 'spoor', 3, 140),
  ('spoor-ijs', 'spoor', 3, 125),
  ('spoor-kermis', 'spoor', 4, 440),
  ('spoor-goud', 'spoor', 5, 1400),
  ('pet-rood', 'mascotte', 1, 12),
  ('pet-wit', 'mascotte', 1, 10),
  ('muts-grijs', 'mascotte', 1, 14),
  ('muts-oranje', 'mascotte', 1, 16),
  ('emmer-blauw', 'mascotte', 1, 18),
  ('krant', 'mascotte', 2, 34),
  ('pion', 'mascotte', 2, 45),
  ('pot', 'mascotte', 2, 40),
  ('helm', 'mascotte', 2, 48),
  ('lamp', 'mascotte', 2, 52),
  ('propeller', 'mascotte', 3, 120),
  ('cactus', 'mascotte', 3, 130),
  ('hoge-hoed', 'mascotte', 3, 145),
  ('vis', 'mascotte', 3, 110),
  ('folie', 'mascotte', 3, 160),
  ('rooster', 'mascotte', 4, 420),
  ('duif', 'mascotte', 4, 460),
  ('frituur', 'mascotte', 4, 380),
  ('hoorns', 'mascotte', 4, 440),
  ('dievenmasker', 'mascotte', 4, 520),
  ('krans', 'mascotte', 5, 1400),
  ('kroon', 'mascotte', 5, 1600),
  ('tv', 'mascotte', 5, 1500),
  ('oog', 'mascotte', 5, 1750),
  ('bliksem', 'mascotte', 5, 1300),
  ('jaldabaoth', 'mascotte', 6, 9000),
  ('klomp', 'mascotte', 2, 46),
  ('slof', 'mascotte', 2, 40),
  ('flippers', 'mascotte', 3, 130),
  ('skates', 'mascotte', 3, 140),
  ('brood-schoen', 'mascotte', 4, 470),
  ('veer', 'mascotte', 4, 410),
  ('ballon', 'mascotte', 2, 44),
  ('klok', 'mascotte', 3, 150),
  ('frikandel', 'mascotte', 3, 155),
  ('nietmachine', 'mascotte', 4, 490),
  ('jetpack', 'mascotte', 4, 510),
  ('vleugels', 'mascotte', 5, 1600),
  ('armen', 'mascotte', 6, 8500)
on conflict (id) do update set slot = excluded.slot, rarity = excluded.rarity, value = excluded.value;
-- The price is a little above what is in a box on average.
insert into public.kist_boxes (id, place, price, odds, slots) values
  ('bananendoos', 1, 26, '{80000,16500,3000,450,50,0}', null),
  ('kleedhok', 2, 75, '{46000,34000,15500,3900,560,40}', '{shirt,schoenen,haar,armen}'),
  ('drukkerij', 3, 75, '{46000,34000,15500,3900,560,40}', '{plaat,prop,spoor,mascotte}'),
  ('alles-of-niets', 4, 100, '{96000,0,0,0,3700,300}', null),
  ('var-kluis', 5, 240, '{0,42000,38000,16000,3700,300}', null),
  ('demiurg', 6, 610, '{0,0,46000,38000,14500,1500}', null)
on conflict (id) do update set place = excluded.place, price = excluded.price, odds = excluded.odds, slots = excluded.slots;

/* Chance ------------------------------------------------------------------------------- */
-- A whole number from 0 up to n, from 48 unpredictable bits.
create or replace function public.kist__roll(n bigint) returns bigint
language sql volatile set search_path = '' as $$
  select ('x' || left(replace(gen_random_uuid()::text, '-', ''), 12))::bit(48)::bigint % n
$$;
create or replace function public.kist__pull(p_box public.kist_boxes) returns public.kist_items
language plpgsql volatile set search_path = '' as $$
declare roll integer := public.kist__roll(100000); level integer := 0; pool public.kist_items[];
begin
  loop
    level := level + 1;
    roll := roll - p_box.odds[level];
    exit when roll < 0;
  end loop;
  select array_agg(i order by i.id) into pool from public.kist_items i where i.rarity = level and (p_box.slots is null or i.slot = any(p_box.slots));
  return pool[1 + public.kist__roll(cardinality(pool))];
end $$;

/* The wallet --------------------------------------------------------------------------- */
create or replace function public.kist__today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Europe/Amsterdam')::date $$;

-- Makes a wallet if there is none, locks it and says what is in it.
create or replace function public.kist__wallet(p_user uuid) returns public.kist_wallets
language plpgsql volatile set search_path = '' as $$
declare w public.kist_wallets;
begin
  insert into public.kist_wallets (user_id, credits) values (p_user, 500) on conflict do nothing;
  if found then insert into public.kist_ledger (user_id, amount, why, ref) values (p_user, 500, 'welkom', '') on conflict do nothing; end if;
  select * into w from public.kist_wallets where user_id = p_user for update;
  return w;
end $$;

-- True when it was booked; false when this event had been booked before. Too little in the
-- wallet breaks on the table's own check, so nothing can go below zero.
create or replace function public.kist__book(p_user uuid, p_amount integer, p_why text, p_ref text, p_more jsonb default null) returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  perform public.kist__wallet(p_user);
  insert into public.kist_ledger (user_id, amount, why, ref, more) values (p_user, p_amount, p_why, p_ref, p_more) on conflict do nothing;
  if not found then return false; end if;
  update public.kist_wallets set credits = credits + p_amount where user_id = p_user;
  return true;
end $$;

-- Playing pays, up to a limit per day and per game.
create or replace function public.kist__limit(p_why text) returns integer
language sql immutable set search_path = '' as $$ select case p_why when 'potje' then 500 when 'eindeloos' then 400 when 'voetbal' then 300 end $$;
create or replace function public.kist__earned(p_user uuid, p_why text) returns integer
language sql stable set search_path = '' as $$
  select coalesce(sum(amount), 0)::int from public.kist_ledger
    where user_id = p_user and why = p_why and at >= (public.kist__today()::timestamp at time zone 'Europe/Amsterdam')
$$;
create or replace function public.kist__earn(p_user uuid, p_amount integer, p_why text, p_ref text) returns void
language plpgsql volatile set search_path = '' as $$
declare amount integer;
begin
  perform public.kist__wallet(p_user);
  amount := least(p_amount, public.kist__limit(p_why) - public.kist__earned(p_user, p_why));
  if amount > 0 then perform public.kist__book(p_user, amount, p_why, p_ref); end if;
end $$;

-- The games themselves know nothing about credits: these look at finished results. If
-- anything goes wrong here, the result of the game is still saved.
create or replace function public.kist__on_run() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if old.finished_at is null and new.finished_at is not null and new.score > 0 then
    perform public.kist__earn(new.user_id, least(60, 5 + new.score / 50), 'eindeloos', new.id::text);
  end if;
  return null;
exception when others then raise warning 'kist run: %', sqlerrm; return null;
end $$;
create or replace function public.kist__on_party() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare p record; people integer := (select count(distinct u) from unnest(new.users) u);
begin
  -- Only games that were played to the end. Against people pays double.
  if new.reason = 'score' then
    for p in select u, i from unnest(new.users) with ordinality q(u, i) where u is not null order by u loop
      perform public.kist__earn(p.u, case when (p.i + 1) / 2 = new.winner then 25 else 10 end * case when people > 1 then 2 else 1 end, 'potje', new.id::text);
    end loop;
  end if;
  return null;
exception when others then raise warning 'kist party: %', sqlerrm; return null;
end $$;
create or replace function public.kist__on_voetbal() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare p record;
begin
  for p in select u, i from unnest(new.users) with ordinality q(u, i) where u is not null order by u loop
    perform public.kist__earn(p.u, case when new.mode = 'pens' then 1 else 2 end * case when (p.i + 3) / 4 = new.winner then 25 when new.winner = 0 then 15 else 10 end, 'voetbal', new.id::text);
  end loop;
  return null;
exception when others then raise warning 'kist voetbal: %', sqlerrm; return null;
end $$;
drop trigger if exists kist_on_run on public.game_runs;
create trigger kist_on_run after update of finished_at on public.game_runs for each row execute function public.kist__on_run();
drop trigger if exists kist_on_party on public.party_results;
create trigger kist_on_party after insert on public.party_results for each row execute function public.kist__on_party();
drop trigger if exists kist_on_voetbal on public.voetbal_results;
create trigger kist_on_voetbal after insert on public.voetbal_results for each row execute function public.kist__on_voetbal();

/* Boxes, clothes and the daily reward --------------------------------------------------- */
create or replace function public.kist_open(p_box text, p_count integer, p_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); b public.kist_boxes; w public.kist_wallets; it public.kist_items; got jsonb := '[]'; back integer := 0; twice boolean; before jsonb;
begin
  select * into b from public.kist_boxes where id = p_box;
  if b.id is null or p_key is null or p_count is null or p_count not between 1 and 5 then return jsonb_build_object('error', 'invalid'); end if;
  w := public.kist__wallet(me);
  -- Asked again after a lost connection: the same answer, not a second box.
  select more into before from public.kist_ledger where user_id = me and why = 'box' and ref = p_key::text;
  if found then return before || jsonb_build_object('credits', w.credits); end if;
  if w.credits < b.price * p_count then return jsonb_build_object('error', 'poor'); end if;
  for i in 1..p_count loop
    it := public.kist__pull(b);
    insert into public.kist_inventory (user_id, item) values (me, it.id) on conflict do nothing;
    twice := not found;
    if twice then back := back + it.value / 2; end if;
    got := got || jsonb_build_array(jsonb_build_object('id', it.id, 'twice', twice, 'back', case when twice then it.value / 2 else 0 end));
  end loop;
  perform public.kist__book(me, back - b.price * p_count, 'box', p_key::text, jsonb_build_object('box', b.id, 'got', got, 'back', back));
  return jsonb_build_object('box', b.id, 'got', got, 'back', back, 'credits', w.credits + back - b.price * p_count);
end $$;

-- Everything you opened lately: which box, what it cost and what came out.
create or replace function public.kist_history() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', x.at, 'box', x.more->>'box', 'got', x.more->'got', 'paid', (x.more->>'back')::int - x.amount) order by x.id desc), '[]')
  from (select id, at, amount, more from public.kist_ledger where user_id = public.duel__me() and why = 'box' order by id desc limit 40) x
$$;

create or replace function public.kist_wear(p_slot text, p_item text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); now_on jsonb;
begin
  if p_slot not in ('shirt', 'schoenen', 'haar', 'armen', 'plaat', 'prop', 'spoor', 'mascotte') or p_slot is null then return jsonb_build_object('error', 'invalid'); end if;
  if p_item is not null and not exists (select 1 from public.kist_inventory v join public.kist_items i on i.id = v.item where v.user_id = me and v.item = p_item and i.slot = p_slot)
    then return jsonb_build_object('error', 'not_yours'); end if;
  insert into public.kist_outfits as o (user_id, outfit) values (me, jsonb_strip_nulls(jsonb_build_object(p_slot, p_item)))
    on conflict (user_id) do update set outfit = jsonb_strip_nulls(o.outfit || jsonb_build_object(p_slot, p_item)) returning outfit into now_on;
  return jsonb_build_object('outfit', now_on);
end $$;

-- Once a day (midnight in Amsterdam): a random number of credits, and more for every day in a row.
create or replace function public.kist_daily() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; today date := public.kist__today(); roll integer; tier integer; base integer; bonus integer; days integer;
begin
  w := public.kist__wallet(me);
  if w.daily_on = today then return jsonb_build_object('error', 'already', 'credits', w.credits); end if;
  roll := public.kist__roll(1000);
  tier := case when roll < 550 then 1 when roll < 850 then 2 when roll < 960 then 3 when roll < 995 then 4 else 5 end;
  base := case tier when 1 then 75 + public.kist__roll(76) when 2 then 151 + public.kist__roll(150) when 3 then 301 + public.kist__roll(300) when 4 then 601 + public.kist__roll(900) else 5000 end;
  days := case when w.daily_on = today - 1 then w.streak + 1 else 1 end;
  bonus := least(10, days - 1) * 15;
  update public.kist_wallets set daily_on = today, streak = days where user_id = me;
  perform public.kist__book(me, base + bonus, 'dag', today::text);
  delete from public.kist_ledger where user_id = me and at < now() - interval '120 days' and why <> 'welkom';
  return jsonb_build_object('tier', tier, 'base', base, 'bonus', bonus, 'streak', days, 'credits', w.credits + base + bonus);
end $$;

create or replace function public.kist_give(p_user uuid, p_amount integer, p_note text default '') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; amount integer := p_amount;
begin
  if not public.archive_is_admin() then raise exception 'admins_only' using errcode = '42501'; end if;
  if amount is null or amount = 0 or abs(amount) > 100000 or not exists (select 1 from public.profiles where id = p_user) then return jsonb_build_object('error', 'invalid'); end if;
  w := public.kist__wallet(p_user);
  amount := greatest(amount, -w.credits);
  if w.credits::bigint + amount > 100000000 then return jsonb_build_object('error', 'invalid'); end if;
  perform public.kist__book(p_user, amount, 'admin', gen_random_uuid()::text, jsonb_build_object('by', me, 'note', left(btrim(coalesce(p_note, '')), 80)));
  return jsonb_build_object('credits', w.credits + amount);
end $$;

/* Battles ------------------------------------------------------------------------------------ */
create or replace function public.kist__modes(p jsonb, p_sides integer, p_rounds integer) returns jsonb
language sql immutable set search_path = '' as $$
  select case when coalesce(p->>'group' = 'true', false) then jsonb_build_object('group', true, 'crazy', false, 'terminal', false, 'finale', 'none', 'fast', coalesce(p->>'fast' = 'true', false))
  else jsonb_build_object('group', false, 'crazy', coalesce(p->>'crazy' = 'true', false),
    -- The reaper needs a round for everybody he takes, and looks at every round.
    'terminal', coalesce(p->>'terminal' = 'true', false) and coalesce(p->>'finale', '') <> 'reaper',
    'finale', case when p->>'finale' in ('coinflip', 'jackpot') then p->>'finale' when p->>'finale' = 'reaper' and p_rounds >= p_sides - 1 then 'reaper' else 'none' end,
    'fast', coalesce(p->>'fast' = 'true', false)) end
$$;
create or replace function public.kist__battle(b public.kist_battles) returns jsonb
language sql volatile set search_path = '' as $$
  select jsonb_build_object('id', b.id, 'private', b.is_private, 'status', b.status, 'host', b.host, 'sides', b.sides, 'size', b.size, 'modes', b.modes, 'boxes', to_jsonb(b.boxes), 'price', b.price,
    'users', to_jsonb(b.users), 'bots', to_jsonb(b.bots), 'result', b.result, 'started', extract(epoch from b.started_at) * 1000, 'now', public.duel__now(),
    'people', coalesce((select jsonb_object_agg(p.id, jsonb_build_object('name', p.username, 'face', p.avatar_url, 'position', p.avatar_position)) from public.profiles p where p.id = any(b.users)), '{}'))
$$;
create or replace function public.kist__tell(b public.kist_battles) returns void
language plpgsql volatile set search_path = '' as $$
begin
  perform realtime.send(public.kist__battle(b), 'battle', 'kist:' || b.id, true);
end $$;
create or replace function public.kist__mine(b public.kist_battles, p_user uuid) returns jsonb
language sql volatile set search_path = '' as $$ select public.kist__battle(b) || case when p_user = any(b.users) then jsonb_build_object('code', b.code) else '{}' end $$;

-- Everybody gets their money back.
create or replace function public.kist__cancel(p_id uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare b public.kist_battles; u uuid;
begin
  update public.kist_battles set status = 'gone' where id = p_id and status = 'lobby' returning * into b;
  if b.id is null then return; end if;
  for u in select x from unnest(b.users) x where x is not null order by x loop perform public.kist__book(u, b.price, 'battle-terug', b.id || ':' || public.duel__now()); end loop;
  perform public.kist__tell(b);
end $$;
create or replace function public.kist__sweep() returns void
language plpgsql volatile set search_path = '' as $$
declare old uuid;
begin
  for old in select id from public.kist_battles where status = 'lobby' and created_at < now() - interval '10 minutes' order by id for update skip locked loop perform public.kist__cancel(old); end loop;
  delete from public.kist_battles where status <> 'lobby' and created_at < now() - interval '2 days';
end $$;

-- All places taken: everything is drawn at once, here. The browsers then all show the same
-- film of it, counted from started_at.
create or replace function public.kist__fight(b public.kist_battles) returns public.kist_battles
language plpgsql volatile set search_path = '' as $$
declare seats integer := b.sides * b.size; rounds integer := cardinality(b.boxes); crazy boolean := b.modes->>'crazy' = 'true'; finale text := b.modes->>'finale';
  pulls jsonb := '[]'; line jsonb; it public.kist_items; pot integer := 0; score integer[] := array_fill(0, array[b.sides::int]); this integer[]; box public.kist_boxes;
  alive boolean[] := array_fill(true, array[b.sides::int]); fallen jsonb := '[]'; falls integer; side integer; s integer; winner integer; weight double precision[]; total double precision; roll double precision; pay integer[]; best integer[]; people integer;
begin
  for r in 1..rounds loop
    select * into box from public.kist_boxes where id = b.boxes[r];
    line := '[]'; this := array_fill(0, array[b.sides::int]);
    for s in 1..seats loop
      it := public.kist__pull(box); side := (s - 1) / b.size + 1;
      line := line || to_jsonb(it.id); this[side] := this[side] + it.value; pot := pot + it.value;
    end loop;
    pulls := pulls || jsonb_build_array(line);
    if b.modes->>'terminal' = 'true' then score := this;
    else for i in 1..b.sides loop score[i] := score[i] + this[i]; end loop; end if;
    falls := null;
    if finale = 'reaper' and r > rounds - (b.sides - 1) then
      -- The lowest of this round falls (with Crazy the highest); a tie is drawn.
      select i into falls from generate_series(1, b.sides) i where alive[i] order by case when crazy then -this[i] else this[i] end, gen_random_uuid() limit 1;
      alive[falls] := false;
    end if;
    fallen := fallen || to_jsonb(array[falls]);
  end loop;
  -- Best first; a tie is drawn.
  select array_agg(i order by case when crazy then score[i] else -score[i] end, gen_random_uuid()) into best from generate_series(1, b.sides) i;
  if b.modes->>'group' = 'true' then winner := 0;
  elsif finale = 'reaper' then winner := array_position(alive, true);
  elsif finale = 'coinflip' then winner := best[1 + public.kist__roll(2)];
  elsif finale = 'jackpot' then
    -- A wheel: your share of it is your share of the value. With Crazy it is upside down.
    select array_agg(case when crazy then 1.0 / score[i] else score[i] end order by i) into weight from generate_series(1, b.sides) i;
    select sum(x) into total from unnest(weight) x;
    select array_agg(x / total order by o) into weight from unnest(weight) with ordinality q(x, o);
    roll := public.kist__roll(1000000000) / 1000000000.0; total := 0; winner := b.sides;
    for i in 1..b.sides loop total := total + weight[i]; if roll < total then winner := i; exit; end if; end loop;
  else winner := best[1]; end if;
  people := case when winner = 0 then seats else b.size end;
  select array_agg(case when winner = 0 or (k - 1) / b.size + 1 = winner then pot / people else 0 end order by k) into pay from generate_series(1, seats) k;
  b.result := jsonb_strip_nulls(jsonb_build_object('pulls', pulls, 'scores', to_jsonb(score), 'winner', winner, 'pot', pot, 'pay', to_jsonb(pay),
    'pair', case when finale = 'coinflip' then to_jsonb(best[1:2]) end, 'chance', to_jsonb(weight), 'roll', case when finale = 'jackpot' then roll end)) || jsonb_build_object('fallen', fallen);
  b.status := 'done'; b.started_at := now();
  for s in select i from generate_series(1, seats) i where b.users[i] is not null and pay[i] > 0 order by b.users[i] loop
    perform public.kist__book(b.users[s], pay[s], 'battle-winst', b.id::text);
  end loop;
  return b;
end $$;
create or replace function public.kist__store(b public.kist_battles) returns void
language sql volatile set search_path = '' as $$
  update public.kist_battles set status = b.status, users = b.users, bots = b.bots, result = b.result, started_at = b.started_at where id = b.id
$$;
create or replace function public.kist__in_lobby(p_user uuid) returns uuid
language sql stable set search_path = '' as $$ select id from public.kist_battles where status = 'lobby' and users @> array[p_user] limit 1 $$;

create or replace function public.kist_battle_make(p_boxes text[], p_sides integer, p_size integer, p_modes jsonb, p_private boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; b public.kist_battles; cost integer; rounds integer := coalesce(cardinality(p_boxes), 0);
begin
  perform public.kist__sweep();
  if rounds not between 1 and 10 or (p_sides, p_size) not in ((2, 1), (3, 1), (4, 1), (2, 2)) or p_sides is null or p_size is null then return jsonb_build_object('error', 'invalid'); end if;
  select sum(k.price) into cost from unnest(p_boxes) x join public.kist_boxes k on k.id = x having count(*) = rounds;
  if cost is null then return jsonb_build_object('error', 'invalid'); end if;
  w := public.kist__wallet(me);
  if public.kist__in_lobby(me) is not null then return jsonb_build_object('error', 'busy'); end if;
  if w.credits < cost then return jsonb_build_object('error', 'poor'); end if;
  for attempt in 1..8 loop
    begin
      insert into public.kist_battles (code, is_private, host, sides, size, modes, boxes, price, users, bots)
        values (public.party__code(), coalesce(p_private, false), me, p_sides, p_size, public.kist__modes(coalesce(p_modes, '{}'), p_sides, rounds), p_boxes, cost,
          array[me] || array_fill(null::uuid, array[p_sides * p_size - 1]), array_fill(false, array[p_sides * p_size])) returning * into b;
      perform public.kist__book(me, -cost, 'battle', b.id || ':' || public.duel__now());
      return public.kist__mine(b, me);
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

create or replace function public.kist_battle_join(p_battle uuid default null, p_code text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); b public.kist_battles; w public.kist_wallets; tries integer; seat integer;
begin
  if p_battle is null then
    insert into public.duel_code_attempts as a (user_id, attempts) values (me, 1)
    on conflict (user_id) do update set
      attempts = case when a.window_started_at < now() - interval '1 minute' then 1 else a.attempts + 1 end,
      window_started_at = case when a.window_started_at < now() - interval '1 minute' then now() else a.window_started_at end
    returning attempts into tries;
    if tries > 10 then return jsonb_build_object('error', 'too_many'); end if;
    select * into b from public.kist_battles d where d.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  else
    select * into b from public.kist_battles d where d.id = p_battle and (not d.is_private or d.users @> array[me]) for update;
  end if;
  if b.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if me = any(b.users) then return public.kist__mine(b, me); end if;
  if b.status <> 'lobby' or b.created_at < now() - interval '10 minutes' then return jsonb_build_object('error', 'too_late'); end if;
  w := public.kist__wallet(me);
  if public.kist__in_lobby(me) is not null then return jsonb_build_object('error', 'busy'); end if;
  if w.credits < b.price then return jsonb_build_object('error', 'poor'); end if;
  -- The emptiest side first, so two friends face each other.
  select i into seat from generate_series(1, cardinality(b.users)) i where b.users[i] is null and not b.bots[i]
    order by (select count(*) from generate_series(1, cardinality(b.users)) k where (k - 1) / b.size = (i - 1) / b.size and (b.users[k] is not null or b.bots[k])), i limit 1;
  if seat is null then return jsonb_build_object('error', 'too_late'); end if;
  b.users[seat] := me;
  perform public.kist__book(me, -b.price, 'battle', b.id || ':' || public.duel__now());
  if not exists (select 1 from generate_series(1, cardinality(b.users)) i where b.users[i] is null and not b.bots[i]) then b := public.kist__fight(b); end if;
  perform public.kist__store(b); perform public.kist__tell(b);
  return public.kist__mine(b, me);
end $$;

-- The host does not want to wait: bots take the empty places. They bring their own boxes and
-- draw with the same odds, so against bots you win and lose as often as against people.
create or replace function public.kist_battle_bots(p_battle uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); b public.kist_battles;
begin
  select * into b from public.kist_battles where id = p_battle and host = me for update;
  if b.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if b.status = 'lobby' then
    for i in 1..cardinality(b.users) loop if b.users[i] is null then b.bots[i] := true; end if; end loop;
    b := public.kist__fight(b);
    perform public.kist__store(b); perform public.kist__tell(b);
  end if;
  return public.kist__mine(b, me);
end $$;

create or replace function public.kist_battle_leave(p_battle uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); b public.kist_battles;
begin
  select * into b from public.kist_battles where id = p_battle and users @> array[me] for update;
  if b.id is null or b.status <> 'lobby' then return jsonb_build_object('error', 'too_late'); end if;
  if b.host = me then perform public.kist__cancel(b.id); return jsonb_build_object('ok', true); end if;
  b.users[array_position(b.users, me)] := null;
  perform public.kist__book(me, b.price, 'battle-terug', b.id || ':' || public.duel__now());
  perform public.kist__store(b); perform public.kist__tell(b);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.kist_battle_get(p_battle uuid) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.kist__mine(b, public.duel__me()) from public.kist_battles b where b.id = p_battle and (not b.is_private or b.users @> array[public.duel__me()])
$$;

-- Everything the Rewards page shows.
create or replace function public.kist_board() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets;
begin
  perform public.kist__sweep();
  w := public.kist__wallet(me);
  return jsonb_build_object('credits', w.credits, 'daily', w.daily_on is distinct from public.kist__today(),
    'streak', case when w.daily_on >= public.kist__today() - 1 then w.streak else 0 end,
    'items', coalesce((select jsonb_agg(item order by got_at desc) from public.kist_inventory where user_id = me), '[]'),
    'outfit', coalesce((select outfit from public.kist_outfits where user_id = me), '{}'),
    'boxes', (select jsonb_agg(jsonb_build_object('id', id, 'price', price, 'odds', to_jsonb(odds), 'slots', to_jsonb(slots)) order by place) from public.kist_boxes),
    'earned', (select jsonb_object_agg(k, jsonb_build_array(public.kist__earned(me, k), public.kist__limit(k))) from unnest(array['potje', 'eindeloos', 'voetbal']) k),
    'ledger', coalesce((select jsonb_agg(to_jsonb(x)) from (select at, amount, why, more->>'box' as box, more->>'note' as note from public.kist_ledger where user_id = me order by id desc limit 12) x), '[]'),
    'mine', public.kist__in_lobby(me),
    'battles', coalesce((select jsonb_agg(public.kist__battle(b) - 'result' order by b.created_at desc) from (select * from public.kist_battles where status = 'lobby' and not is_private and created_at > now() - interval '10 minutes' order by created_at desc limit 12) b), '[]'),
    'past', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'sides', b.sides, 'size', b.size, 'modes', b.modes, 'price', b.price, 'at', b.started_at, 'pay', b.result->'pay'->(array_position(b.users, me) - 1)) order by b.started_at desc)
      from (select * from public.kist_battles where status = 'done' and users @> array[me] order by started_at desc limit 5) b), '[]'));
end $$;

/* Realtime: kist:<battle>, only the database speaks --------------------------------------- */
create or replace function public.kist_may_join(p_topic text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare part text[] := regexp_match(coalesce(p_topic, ''), '^kist:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$');
begin
  if part is null then return false; end if;
  return exists (select 1 from public.kist_battles where id = part[1]::uuid and (not is_private or users @> array[auth.uid()]));
end $$;
drop policy if exists "Members watch battles" on realtime.messages;
create policy "Members watch battles" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and public.kist_may_join((select realtime.topic())));

/* Rights ------------------------------------------------------------------------------------- */
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'kist\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    if f.proname not like 'kist\_\_%' then execute format('grant execute on function %s to authenticated', f.signature); end if;
  end loop;
end $$;

commit;
