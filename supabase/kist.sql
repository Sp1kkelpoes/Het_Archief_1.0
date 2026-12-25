-- Het Archief: credits, boxes, clothes, daily rewards and box battles ("kist").
-- Run after games-kamers.sql and voetbal.sql; safe to run again.
--
-- Credits are play money. They cannot be bought, sold or paid out, and there is no code
-- here that could do so. Every draw happens in this file; a browser only says "open" and is
-- told what came out. Draws follow from a secret server seed (its hash is shown beforehand),
-- a client seed the player chooses and a counter, so everybody can check them afterwards
-- (js/huis/eerlijk.js does exactly the same sums).
begin;

create table if not exists public.kist_items (
  id text primary key, slot text not null, rarity smallint not null, value integer not null check (value > 0)
);
-- 7 is from ten thousand, 8 from a million. pool: false is only in boxes that name it.
alter table public.kist_items drop constraint if exists kist_items_rarity_check;
alter table public.kist_items add constraint kist_items_rarity_check check (rarity between 1 and 8);
alter table public.kist_items add column if not exists pool boolean not null default true;
-- odds: chance per rarity, in 100000ths. slots: what can be in it, null for everything.
create table if not exists public.kist_boxes (
  id text primary key, place smallint not null, price integer not null check (price > 0), odds integer[] not null, slots text[]
);
-- Some boxes hold a few chosen things, each with its own weight (together 100000). kind:
-- 'shop' for everybody, 'level' only as a reward, 'own' made by a player.
alter table public.kist_boxes add column if not exists kind text not null default 'shop';
alter table public.kist_boxes add column if not exists items text[];
alter table public.kist_boxes add column if not exists weights integer[];
alter table public.kist_boxes add column if not exists owner uuid references public.profiles(id) on delete set null;
alter table public.kist_boxes add column if not exists name text;
alter table public.kist_boxes add column if not exists color text;
alter table public.kist_boxes add column if not exists opened integer not null default 0;
alter table public.kist_boxes add column if not exists gone boolean not null default false;
alter table public.kist_boxes add column if not exists made_at timestamptz not null default now();
create index if not exists kist_boxes_owner on public.kist_boxes (owner);
create table if not exists public.kist_wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  credits bigint not null default 0 check (credits >= 0),
  streak integer not null default 0,
  daily_on date
);
-- wager: everything ever staked, which makes the level. claimed: the last level rewarded.
alter table public.kist_wallets add column if not exists wager bigint not null default 0;
alter table public.kist_wallets add column if not exists claimed integer not null default 0;
-- Every credit that comes or goes. The same event can never count twice.
create table if not exists public.kist_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now(),
  amount bigint not null,
  why text not null,
  ref text not null,
  more jsonb,
  unique (user_id, why, ref)
);
-- There is no largest bet, so sums do not fit in an integer.
alter table public.kist_wallets alter column credits type bigint;
alter table public.kist_ledger alter column amount type bigint;
create index if not exists kist_ledger_recent on public.kist_ledger (user_id, at desc);
create table if not exists public.kist_inventory (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item text not null references public.kist_items(id),
  got_at timestamptz not null default now(),
  primary key (user_id, item)
);
alter table public.kist_inventory add column if not exists count integer not null default 1 check (count > 0);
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
-- loans: the part of the price somebody borrows, in percent; that part of a win goes back.
-- kept: which finds of the winner were taken as things instead of credits.
alter table public.kist_battles add column if not exists loans smallint[];
alter table public.kist_battles add column if not exists server text;
alter table public.kist_battles add column if not exists kept integer[] not null default '{}';
create unique index if not exists kist_battles_code on public.kist_battles (code);
create index if not exists kist_battles_users on public.kist_battles using gin (users);
create index if not exists kist_battles_host on public.kist_battles (host);
create index if not exists kist_battles_status on public.kist_battles (status, created_at desc);

-- The seeds behind somebody's draws. The server seed stays secret until it is replaced.
create table if not exists public.kist_seeds (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  server text not null, client text not null, nonce integer not null default 0, at timestamptz not null default now()
);
create table if not exists public.kist_seeds_old (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  server text not null, client text not null, nonce integer not null, ended_at timestamptz not null default now()
);
create index if not exists kist_seeds_old_user on public.kist_seeds_old (user_id, id desc);

alter table public.kist_seeds enable row level security;
alter table public.kist_seeds_old enable row level security;
revoke all on public.kist_seeds, public.kist_seeds_old from public, anon, authenticated;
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
insert into public.kist_items (id, slot, rarity, value, pool) values
  ('kit-rood', 'shirt', 1, 10, true),
  ('kit-blauw', 'shirt', 1, 11, true),
  ('kit-groen', 'shirt', 1, 12, true),
  ('kit-oranje', 'shirt', 1, 14, true),
  ('kit-strepen', 'shirt', 2, 38, true),
  ('kit-zebra', 'shirt', 2, 42, true),
  ('kit-hoepel', 'shirt', 2, 40, true),
  ('kit-baan', 'shirt', 2, 46, true),
  ('kit-helft', 'shirt', 2, 44, true),
  ('kit-sjerp', 'shirt', 3, 125, true),
  ('kit-kruis', 'shirt', 3, 130, true),
  ('kit-azuur', 'shirt', 3, 135, true),
  ('kit-mouw', 'shirt', 3, 120, true),
  ('kit-geo', 'shirt', 4, 430, true),
  ('kit-schaduw', 'shirt', 4, 450, true),
  ('kit-zonsop', 'shirt', 4, 470, true),
  ('kit-goudbies', 'shirt', 5, 1500, true),
  ('kit-wit-goud', 'shirt', 5, 1600, true),
  ('kit-kampioen', 'shirt', 6, 8000, true),
  ('schoen-zwart', 'schoenen', 1, 10, true),
  ('schoen-wit', 'schoenen', 1, 12, true),
  ('schoen-rood', 'schoenen', 1, 13, true),
  ('schoen-blauw', 'schoenen', 2, 40, true),
  ('schoen-geel', 'schoenen', 2, 44, true),
  ('schoen-mint', 'schoenen', 3, 130, true),
  ('schoen-roze', 'schoenen', 3, 140, true),
  ('schoen-chroom', 'schoenen', 4, 440, true),
  ('schoen-paars', 'schoenen', 4, 420, true),
  ('schoen-goud', 'schoenen', 5, 1450, true),
  ('schoen-zwartgoud', 'schoenen', 6, 7800, true),
  ('haar-kort', 'haar', 1, 10, true),
  ('haar-fade', 'haar', 1, 12, true),
  ('haar-kaal', 'haar', 1, 11, true),
  ('haar-krul', 'haar', 2, 40, true),
  ('haar-lang', 'haar', 2, 42, true),
  ('haar-knot', 'haar', 2, 45, true),
  ('haar-band', 'haar', 3, 125, true),
  ('haar-kuif', 'haar', 3, 130, true),
  ('haar-vlechten', 'haar', 4, 430, true),
  ('haar-hanenkam', 'haar', 4, 410, true),
  ('haar-platina', 'haar', 5, 1400, true),
  ('arm-polsband', 'armen', 1, 13, true),
  ('arm-zwart', 'armen', 1, 14, true),
  ('arm-wit', 'armen', 2, 38, true),
  ('arm-handschoen', 'armen', 2, 46, true),
  ('arm-aanvoerder', 'armen', 4, 480, true),
  ('arm-goud', 'armen', 5, 1500, true),
  ('plaat-rood', 'plaat', 1, 12, true),
  ('plaat-streep', 'plaat', 1, 14, true),
  ('plaat-hout', 'plaat', 2, 36, true),
  ('plaat-blok', 'plaat', 2, 40, true),
  ('plaat-friet', 'plaat', 3, 120, true),
  ('plaat-lat', 'plaat', 3, 135, true),
  ('plaat-neon', 'plaat', 4, 450, true),
  ('plaat-goud', 'plaat', 5, 1500, true),
  ('plaat-zwaard', 'plaat', 6, 7500, true),
  ('prop-rood', 'prop', 1, 12, true),
  ('prop-kaas', 'prop', 2, 44, true),
  ('prop-bal', 'prop', 2, 38, true),
  ('prop-oog', 'prop', 3, 145, true),
  ('prop-duif', 'prop', 3, 130, true),
  ('prop-ster', 'prop', 4, 460, true),
  ('prop-gehakt', 'prop', 4, 400, true),
  ('prop-zon', 'prop', 5, 1550, true),
  ('spoor-rood', 'spoor', 1, 14, true),
  ('spoor-inkt', 'spoor', 2, 42, true),
  ('spoor-vuur', 'spoor', 3, 140, true),
  ('spoor-ijs', 'spoor', 3, 125, true),
  ('spoor-kermis', 'spoor', 4, 440, true),
  ('spoor-goud', 'spoor', 5, 1400, true),
  ('pet-rood', 'mascotte', 1, 12, true),
  ('pet-wit', 'mascotte', 1, 10, true),
  ('muts-grijs', 'mascotte', 1, 14, true),
  ('muts-oranje', 'mascotte', 1, 16, true),
  ('emmer-blauw', 'mascotte', 1, 18, true),
  ('krant', 'mascotte', 2, 34, true),
  ('pion', 'mascotte', 2, 45, true),
  ('pot', 'mascotte', 2, 40, true),
  ('helm', 'mascotte', 2, 48, true),
  ('lamp', 'mascotte', 2, 52, true),
  ('propeller', 'mascotte', 3, 120, true),
  ('cactus', 'mascotte', 3, 130, true),
  ('hoge-hoed', 'mascotte', 3, 145, true),
  ('vis', 'mascotte', 3, 110, true),
  ('folie', 'mascotte', 3, 160, true),
  ('rooster', 'mascotte', 4, 420, true),
  ('duif', 'mascotte', 4, 460, true),
  ('frituur', 'mascotte', 4, 380, true),
  ('hoorns', 'mascotte', 4, 440, true),
  ('dievenmasker', 'mascotte', 4, 520, true),
  ('krans', 'mascotte', 5, 1400, true),
  ('kroon', 'mascotte', 5, 1600, true),
  ('tv', 'mascotte', 5, 1500, true),
  ('oog', 'mascotte', 5, 1750, true),
  ('bliksem', 'mascotte', 5, 1300, true),
  ('jaldabaoth', 'mascotte', 6, 9000, true),
  ('klomp', 'mascotte', 2, 46, true),
  ('slof', 'mascotte', 2, 40, true),
  ('flippers', 'mascotte', 3, 130, true),
  ('skates', 'mascotte', 3, 140, true),
  ('brood-schoen', 'mascotte', 4, 470, true),
  ('veer', 'mascotte', 4, 410, true),
  ('ballon', 'mascotte', 2, 44, true),
  ('klok', 'mascotte', 3, 150, true),
  ('frikandel', 'mascotte', 3, 155, true),
  ('nietmachine', 'mascotte', 4, 490, true),
  ('jetpack', 'mascotte', 4, 510, true),
  ('vleugels', 'mascotte', 5, 1600, true),
  ('armen', 'mascotte', 6, 8500, true),
  ('kit-wijn', 'shirt', 1, 12, true),
  ('kit-geel', 'shirt', 1, 13, true),
  ('kit-grijs', 'shirt', 1, 10, true),
  ('kit-wesp', 'shirt', 2, 44, true),
  ('kit-suiker', 'shirt', 2, 40, true),
  ('kit-inkt', 'shirt', 2, 47, true),
  ('kit-tape', 'shirt', 2, 42, true),
  ('kit-bloed', 'shirt', 3, 140, true),
  ('kit-gif', 'shirt', 3, 128, true),
  ('kit-nacht', 'shirt', 3, 132, true),
  ('kit-plank', 'shirt', 3, 122, true),
  ('kit-lava', 'shirt', 4, 455, true),
  ('kit-neon', 'shirt', 4, 440, true),
  ('kit-kermis', 'shirt', 4, 425, true),
  ('kit-zilver', 'shirt', 5, 1450, true),
  ('kit-gifgoud', 'shirt', 5, 1700, true),
  ('kit-robijn', 'shirt', 6, 8800, true),
  ('schoen-bruin', 'schoenen', 1, 11, true),
  ('schoen-grijs', 'schoenen', 1, 10, true),
  ('schoen-oranje', 'schoenen', 2, 42, true),
  ('schoen-groen', 'schoenen', 2, 38, true),
  ('schoen-turkoois', 'schoenen', 3, 128, true),
  ('schoen-bloed', 'schoenen', 3, 145, true),
  ('schoen-gif', 'schoenen', 4, 460, true),
  ('schoen-inkt', 'schoenen', 4, 430, true),
  ('schoen-ijs', 'schoenen', 5, 1550, true),
  ('schoen-robijn', 'schoenen', 6, 8300, true),
  ('haar-blond', 'haar', 1, 13, true),
  ('haar-rood', 'haar', 2, 43, true),
  ('haar-grijs', 'haar', 2, 38, true),
  ('haar-blondlang', 'haar', 3, 132, true),
  ('haar-zilverknot', 'haar', 3, 126, true),
  ('haar-roze', 'haar', 4, 420, true),
  ('haar-groen', 'haar', 4, 450, true),
  ('haar-inkt', 'haar', 4, 435, true),
  ('haar-goud', 'haar', 5, 1600, true),
  ('haar-vuur', 'haar', 6, 7600, true),
  ('arm-rood', 'armen', 1, 12, true),
  ('arm-blauw', 'armen', 2, 40, true),
  ('arm-afwas', 'armen', 3, 120, true),
  ('arm-bloed', 'armen', 4, 445, true),
  ('arm-zilver', 'armen', 5, 1400, true),
  ('plaat-groen', 'plaat', 1, 12, true),
  ('plaat-blauw', 'plaat', 1, 13, true),
  ('plaat-wesp', 'plaat', 2, 42, true),
  ('plaat-suiker', 'plaat', 2, 38, true),
  ('plaat-gif', 'plaat', 3, 130, true),
  ('plaat-dusk', 'plaat', 3, 125, true),
  ('plaat-lava', 'plaat', 4, 440, true),
  ('plaat-ijs', 'plaat', 4, 455, true),
  ('plaat-zilver', 'plaat', 5, 1400, true),
  ('plaat-bloed', 'plaat', 5, 1650, true),
  ('prop-blauw', 'prop', 1, 12, true),
  ('prop-geel', 'prop', 1, 13, true),
  ('prop-tennis', 'prop', 2, 41, true),
  ('prop-schimmel', 'prop', 3, 128, true),
  ('prop-kater', 'prop', 3, 140, true),
  ('prop-maan', 'prop', 4, 450, true),
  ('prop-goudprop', 'prop', 5, 1450, true),
  ('prop-zwart', 'prop', 6, 8200, true),
  ('spoor-groen', 'spoor', 1, 13, true),
  ('spoor-roze', 'spoor', 2, 40, true),
  ('spoor-gif', 'spoor', 3, 132, true),
  ('spoor-bloed', 'spoor', 4, 460, true),
  ('spoor-nacht', 'spoor', 5, 1500, true),
  ('spoor-alles', 'spoor', 6, 7900, true),
  ('pet-zwart', 'mascotte', 1, 13, true),
  ('muts-rood', 'mascotte', 1, 15, true),
  ('emmer-rood', 'mascotte', 1, 12, true),
  ('klomp-rood', 'mascotte', 2, 44, true),
  ('helm-wit', 'mascotte', 2, 46, true),
  ('ballon-zwart', 'mascotte', 3, 125, true),
  ('hoge-wit', 'mascotte', 3, 150, true),
  ('lamp-rood', 'mascotte', 3, 128, true),
  ('slof-zwart', 'mascotte', 3, 135, true),
  ('vis-goud', 'mascotte', 4, 480, true),
  ('masker-rood', 'mascotte', 4, 500, true),
  ('pot-goud', 'mascotte', 4, 430, true),
  ('hoorns-goud', 'mascotte', 5, 1500, true),
  ('hoge-goud', 'mascotte', 5, 1650, true),
  ('vleugels-zwart', 'mascotte', 5, 1700, true),
  ('kroon-zwart', 'mascotte', 6, 8800, true),
  ('vleugels-goud', 'mascotte', 6, 9500, true),
  ('kit-beton', 'shirt', 1, 11, false),
  ('schoen-modder', 'schoenen', 1, 12, false),
  ('haar-steen', 'haar', 1, 12, false),
  ('arm-geel', 'armen', 1, 13, false),
  ('plaat-tegel', 'plaat', 1, 11, false),
  ('prop-bon', 'prop', 1, 10, false),
  ('spoor-krijt', 'spoor', 1, 12, false),
  ('pet-geel', 'mascotte', 1, 13, false),
  ('kit-camo', 'shirt', 2, 43, false),
  ('kit-brief', 'shirt', 2, 48, false),
  ('plaat-brief', 'plaat', 2, 45, false),
  ('prop-bom', 'prop', 2, 47, false),
  ('spoor-koffie', 'spoor', 2, 41, false),
  ('koelkast', 'mascotte', 2, 49, false),
  ('taart', 'mascotte', 2, 45, false),
  ('schoen-camo', 'schoenen', 2, 41, false),
  ('wc', 'mascotte', 3, 150, false),
  ('wolk', 'mascotte', 3, 142, false),
  ('brein', 'mascotte', 3, 148, false),
  ('kit-ruis', 'shirt', 3, 138, false),
  ('plaat-ruis', 'plaat', 3, 133, false),
  ('prop-schedel', 'prop', 3, 145, false),
  ('haar-wortel', 'haar', 3, 127, false),
  ('spoor-stroom', 'spoor', 3, 136, false),
  ('arm-nacht', 'armen', 3, 129, false),
  ('vuurtoren', 'mascotte', 4, 480, false),
  ('kraan', 'mascotte', 4, 505, false),
  ('ufo', 'mascotte', 4, 520, false),
  ('kit-vlam', 'shirt', 4, 465, false),
  ('plaat-vlam', 'plaat', 4, 460, false),
  ('prop-planeet', 'prop', 4, 455, false),
  ('tank', 'mascotte', 4, 495, false),
  ('haar-ijs', 'haar', 4, 442, false),
  ('spoor-accu', 'spoor', 4, 448, false),
  ('draak', 'mascotte', 5, 1650, false),
  ('datacenter', 'mascotte', 5, 1800, false),
  ('vulkaan', 'mascotte', 5, 1600, false),
  ('kit-sterren', 'shirt', 5, 1700, false),
  ('plaat-ogen', 'plaat', 5, 1550, false),
  ('prop-gat', 'prop', 5, 1620, false),
  ('zwaarden', 'mascotte', 5, 1900, false),
  ('tentakels', 'mascotte', 5, 1750, false),
  ('vuur', 'mascotte', 5, 1500, false),
  ('kernkop', 'mascotte', 6, 9200, false),
  ('orgel', 'mascotte', 6, 8600, false),
  ('kit-ogen', 'shirt', 6, 8400, false),
  ('burcht', 'mascotte', 6, 9000, false),
  ('drakenvleugels', 'mascotte', 6, 9900, false),
  ('zon', 'mascotte', 7, 12500, false),
  ('kit-olie', 'shirt', 7, 15000, false),
  ('schoen-munt', 'schoenen', 7, 17500, false),
  ('prop-diamant', 'prop', 7, 20000, false),
  ('kroon-ijs', 'mascotte', 7, 25000, false),
  ('planeet', 'mascotte', 7, 35000, false),
  ('haar-licht', 'haar', 7, 50000, false),
  ('plaat-hemel', 'plaat', 7, 60000, false),
  ('vleugels-slager', 'mascotte', 7, 75000, false),
  ('molen', 'mascotte', 7, 100000, false),
  ('arm-diamant', 'armen', 7, 125000, false),
  ('spoor-komeet', 'spoor', 7, 150000, false),
  ('ufo-goud', 'mascotte', 7, 175000, false),
  ('kit-knal', 'shirt', 7, 200000, false),
  ('schedel', 'mascotte', 7, 250000, false),
  ('raket', 'mascotte', 7, 320000, false),
  ('draak-zwart', 'mascotte', 7, 400000, false),
  ('plaat-olie', 'plaat', 7, 500000, false),
  ('brein-goud', 'mascotte', 7, 700000, false),
  ('datacenter-goud', 'mascotte', 7, 900000, false),
  ('koffer', 'mascotte', 8, 1000000, false),
  ('kit-biljet', 'shirt', 8, 1250000, false),
  ('zwartgat', 'mascotte', 8, 1500000, false),
  ('kit-kapot', 'shirt', 8, 2000000, false),
  ('schoen-kapot', 'schoenen', 8, 2000000, false),
  ('haar-kapot', 'haar', 8, 2500000, false),
  ('zwaarden-rood', 'mascotte', 8, 3000000, false),
  ('spoor-elders', 'spoor', 8, 4000000, false),
  ('vleugels-draak', 'mascotte', 8, 5000000, false),
  ('prop-ster-echt', 'prop', 8, 6000000, false),
  ('plaat-drukpers', 'plaat', 8, 7000000, false),
  ('automaat', 'mascotte', 8, 7777777, false),
  ('tentakels-zwart', 'mascotte', 8, 8500000, false),
  ('kit-alles', 'shirt', 8, 9000000, false),
  ('archief', 'mascotte', 8, 10000000, false)
on conflict (id) do update set slot = excluded.slot, rarity = excluded.rarity, value = excluded.value, pool = excluded.pool;
-- The price is a little above what is in a box on average: about 95% comes back.
insert into public.kist_boxes (id, kind, place, price, odds, slots, items, weights) values
  ('vuilniszak', 'shop', 1, 16, '{0,0,0,0,0,0}', null, '{kit-grijs,schoen-grijs,pet-wit,emmer-rood,krant,ballon-zwart,duif,kroon-zwart}', '{24000,24000,24000,24000,3000,800,180,20}'),
  ('bananendoos', 'shop', 2, 25, '{80000,16500,3000,450,50,0}', null, null, null),
  ('schoenendoos', 'shop', 3, 50, '{62000,27000,8600,2050,320,30}', '{schoenen}', null, null),
  ('kapsalon', 'shop', 4, 55, '{58000,29000,10000,2600,370,30}', '{haar}', null, null),
  ('ballenbak', 'shop', 5, 60, '{55000,31000,10800,2700,460,40}', '{prop,spoor}', null, null),
  ('snackbar', 'shop', 6, 90, '{0,0,0,0,0,0}', null, '{prop-kaas,pot,plaat-friet,vis,frikandel,prop-schimmel,frituur,prop-gehakt,rooster,brood-schoen,pot-goud}', '{34000,26000,14000,11000,8000,4000,1500,900,350,200,50}'),
  ('kleedhok', 'shop', 7, 75, '{46000,34000,15500,3900,560,40}', '{shirt,schoenen,haar,armen}', null, null),
  ('drukkerij', 'shop', 8, 75, '{46000,34000,15500,3900,560,40}', '{plaat,prop,spoor,mascotte}', null, null),
  ('mutsenmand', 'shop', 9, 85, '{38000,40000,17000,4300,640,60}', '{mascotte}', null, null),
  ('kruitvat', 'shop', 10, 65, '{0,0,0,0,0,0}', null, '{pet-rood,spoor-rood,muts-rood,spoor-vuur,kit-lava,plaat-lava,haar-vuur}', '{50000,25000,15000,6000,2300,1400,300}'),
  ('muntje', 'shop', 11, 90, '{0,0,0,0,0,0}', null, '{pet-wit,folie}', '{50000,50000}'),
  ('alles-of-niets', 'shop', 12, 100, '{96000,0,0,0,3700,300}', null, null, null),
  ('tien-procent', 'shop', 13, 180, '{0,0,0,0,0,0}', null, '{emmer-blauw,tv,kroon}', '{90000,5000,5000}'),
  ('slagerij', 'shop', 14, 205, '{0,0,0,0,0,0}', null, '{schoen-bloed,kit-bloed,lamp-rood,prop-gehakt,spoor-bloed,arm-bloed,plaat-bloed,kit-robijn}', '{34000,30000,24000,5000,3000,3000,900,100}'),
  ('tenuekist', 'shop', 15, 150, '{0,62000,27000,9200,1650,150}', '{shirt}', null, null),
  ('platenkoffer', 'shop', 16, 150, '{0,60000,28000,10000,1850,150}', '{plaat}', null, null),
  ('var-kluis', 'shop', 17, 240, '{0,42000,38000,16000,3700,300}', null, null, null),
  ('duiventil', 'shop', 18, 390, '{0,0,0,0,0,0}', null, '{prop-duif,prop-maan,duif,vleugels,vleugels-zwart,vleugels-goud}', '{62000,18000,14000,3200,2200,600}'),
  ('gifkast', 'shop', 19, 210, '{0,0,0,0,0,0}', null, '{kit-gif,plaat-gif,spoor-gif,prop-kater,schoen-gif,haar-groen,kit-gifgoud}', '{25000,25000,25000,12000,6000,5000,2000}'),
  ('gemaskerd-bal', 'shop', 20, 320, '{0,0,0,0,0,0}', null, '{hoge-wit,hoge-hoed,dievenmasker,masker-rood,hoge-goud,hoorns-goud}', '{40000,30000,13000,13000,3000,1000}'),
  ('demiurg', 'shop', 21, 610, '{0,0,46000,38000,14500,1500}', null, null, null),
  ('goudkoorts', 'shop', 22, 570, '{0,0,0,0,0,0}', null, '{pot,pot-goud,kit-goudbies,kit-wit-goud,schoen-goud,arm-goud,plaat-goud,spoor-goud,kit-gifgoud,haar-goud,prop-goudprop,hoorns-goud,hoge-goud,kit-kampioen,vleugels-goud}', '{52000,26000,1910,1909,1909,1909,1909,1909,1909,1909,1909,1909,1909,700,300}'),
  ('bankkluis', 'shop', 23, 1040, '{0,0,0,72000,24500,3500}', null, null, null),
  ('laatste-oordeel', 'shop', 24, 950, '{0,0,0,0,0,0}', null, '{pet-wit,jaldabaoth,armen,kroon-zwart,vleugels-goud}', '{90000,2500,2500,2500,2500}'),
  ('miljonair', 'shop', 25, 3450, '{0,0,0,0,74000,26000}', null, null, null),
  ('kraslot', 'shop', 26, 38, '{0,0,0,0,0,0}', null, '{prop-bon,pet-wit,spoor-krijt,krant,taart,folie,zon,molen}', '{38000,34000,20890,5000,1500,500,100,10}'),
  ('bouwput', 'shop', 27, 41, '{0,0,0,0,0,0}', null, '{kit-beton,schoen-modder,plaat-tegel,haar-steen,helm,pion,helm-wit,vuurtoren,kraan,ufo-goud}', '{24000,24000,22000,14000,7000,5000,3000,600,390,10}'),
  ('witgoed', 'shop', 28, 205, '{0,0,0,0,0,0}', null, '{koelkast,taart,pot,wc,brein,datacenter,kernkop,datacenter-goud}', '{42000,28000,15000,8000,5000,1890,100,10}'),
  ('storing', 'shop', 29, 410, '{0,0,0,0,0,0}', null, '{kit-ruis,plaat-ruis,spoor-stroom,haar-ijs,spoor-accu,kit-neon,kit-olie,kit-kapot,schoen-kapot}', '{34000,30000,24000,5000,4500,2400,90,5,5}'),
  ('een-procent', 'shop', 30, 1100, '{0,0,0,0,0,0}', null, '{prop-bon,plaat-tegel,molen}', '{60000,39000,1000}'),
  ('een-op-duizend', 'shop', 31, 1100, '{0,0,0,0,0,0}', null, '{prop-bon,kit-grijs,schoen-modder,koffer}', '{50000,30000,19900,100}'),
  ('een-op-tienduizend', 'shop', 32, 1100, '{0,0,0,0,0,0}', null, '{prop-bon,spoor-krijt,zon,kroon-ijs,archief}', '{60000,39800,100,90,10}'),
  ('sterrenwacht', 'shop', 33, 1300, '{0,0,0,0,0,0}', null, '{prop-maan,prop-planeet,ufo,kit-sterren,prop-gat,planeet,plaat-hemel,spoor-komeet,zwartgat}', '{34000,32000,25000,5000,2900,800,240,50,10}'),
  ('wapenkamer', 'shop', 34, 2450, '{0,0,0,0,0,0}', null, '{masker-rood,helm,tank,zwaarden,plaat-zwaard,kernkop,schedel,zwaarden-rood}', '{50000,20000,18000,8500,1600,1390,500,10}'),
  ('drakennest', 'shop', 35, 2250, '{0,0,0,0,0,0}', null, '{hoorns,vis,draak,vulkaan,drakenvleugels,vleugels-slager,draak-zwart,vleugels-draak}', '{46000,20000,24000,7000,2500,400,90,10}'),
  ('hemelpoort', 'shop', 36, 7200, '{0,0,0,0,0,0}', null, '{brein,kroon,zon,kit-olie,schoen-munt,prop-diamant,kroon-ijs,haar-licht,arm-diamant,kit-knal,koffer}', '{40000,24000,14000,9000,6000,4000,1800,900,200,90,10}'),
  ('zwarte-markt', 'shop', 37, 31300, '{0,0,0,0,0,0}', null, '{drakenvleugels,prop-diamant,planeet,vleugels-slager,molen,ufo-goud,schedel,brein-goud,koffer,archief}', '{48000,26000,15000,6000,3000,1200,600,100,80,20}'),
  ('directiekamer', 'shop', 38, 190000, '{0,0,0,0,0,0}', null, '{molen,arm-diamant,spoor-komeet,raket,plaat-olie,datacenter-goud,kit-biljet,zwaarden-rood,automaat,archief}', '{50000,24000,12000,7000,4000,1900,900,150,40,10}'),
  ('einde-van-het-geld', 'shop', 39, 1635000, '{0,0,0,0,0,0}', null, '{koffer,kit-biljet,zwartgat,haar-kapot,spoor-elders,vleugels-draak,prop-ster-echt,plaat-drukpers,tentakels-zwart,kit-alles,archief}', '{47000,24000,14000,7000,4000,2000,900,500,300,200,100}'),
  ('level-1', 'level', 40, 85, '{20000,55000,20000,4500,490,10}', null, null, null),
  ('level-2', 'level', 41, 230, '{0,30000,50000,17000,2800,200}', null, null, null),
  ('level-3', 'level', 42, 620, '{0,0,40000,45000,13500,1500}', null, null, null)
on conflict (id) do update set kind = excluded.kind, place = excluded.place, price = excluded.price, odds = excluded.odds, slots = excluded.slots, items = excluded.items, weights = excluded.weights;

/* Chance ------------------------------------------------------------------------------- */
-- A whole number from 0 up to n, from 48 unpredictable bits.
create or replace function public.kist__roll(n bigint) returns bigint
language sql volatile set search_path = '' as $$
  select ('x' || left(replace(gen_random_uuid()::text, '-', ''), 12))::bit(48)::bigint % n
$$;
drop function if exists public.kist__pull(public.kist_boxes);
-- n numbers from 0 up to 1 out of the seeds: HMAC-SHA256 with the server seed as key over
-- "client:nonce:0", ":1" and so on; every 4 bytes are one number.
create or replace function public.kist__draw(p_server text, p_client text, p_nonce integer, p_count integer) returns double precision[]
language sql immutable set search_path = '' as $$
  select array_agg((get_byte(h.h, i * 4)::bigint * 16777216 + get_byte(h.h, i * 4 + 1) * 65536 + get_byte(h.h, i * 4 + 2) * 256 + get_byte(h.h, i * 4 + 3))::double precision / 4294967296 order by c, i)
  from generate_series(0, (p_count - 1) / 8) c, lateral (select extensions.hmac(convert_to(p_client || ':' || p_nonce || ':' || c, 'UTF8'), convert_to(p_server, 'UTF8'), 'sha256') h offset 0) h, generate_series(0, 7) i
  where c * 8 + i < p_count
$$;
create or replace function public.kist__hash(p_text text) returns text
language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p_text, 'UTF8')), 'hex') $$;
create or replace function public.kist__secret() returns text
language sql volatile set search_path = '' as $$ select encode(extensions.gen_random_bytes(32), 'hex') $$;
-- Somebody's seeds, locked. Made the first time.
create or replace function public.kist__seeds(p_user uuid) returns public.kist_seeds
language plpgsql volatile set search_path = '' as $$
declare s public.kist_seeds;
begin
  insert into public.kist_seeds (user_id, server, client) values (p_user, public.kist__secret(), left(public.kist__secret(), 12)) on conflict do nothing;
  select * into s from public.kist_seeds where user_id = p_user for update;
  return s;
end $$;
-- The next draw of somebody: counts one further. The seeds with the nonce that was used.
create or replace function public.kist__next(p_user uuid) returns public.kist_seeds
language plpgsql volatile set search_path = '' as $$
declare s public.kist_seeds := public.kist__seeds(p_user);
begin
  update public.kist_seeds set nonce = nonce + 1 where user_id = p_user;
  return s;
end $$;
-- The first number says how rare (or which thing, in a box with weights), the second which one.
create or replace function public.kist__pull(p_box public.kist_boxes, p_first double precision, p_second double precision) returns public.kist_items
language plpgsql stable set search_path = '' as $$
declare roll integer := floor(p_first * 100000); level integer := 0; pool public.kist_items[]; it public.kist_items;
begin
  if p_box.items is not null then
    loop level := level + 1; roll := roll - p_box.weights[level]; exit when roll < 0; end loop;
    select * into it from public.kist_items where id = p_box.items[level];
    return it;
  end if;
  loop level := level + 1; roll := roll - p_box.odds[level]; exit when roll < 0; end loop;
  select array_agg(i order by i.id collate "C") into pool from public.kist_items i where i.pool and i.rarity = level and (p_box.slots is null or i.slot = any(p_box.slots));
  return pool[1 + floor(p_second * cardinality(pool))::int];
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
drop function if exists public.kist__book(uuid, integer, text, text, jsonb);
create or replace function public.kist__book(p_user uuid, p_amount bigint, p_why text, p_ref text, p_more jsonb default null) returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  perform public.kist__wallet(p_user);
  insert into public.kist_ledger (user_id, amount, why, ref, more) values (p_user, p_amount, p_why, p_ref, p_more) on conflict do nothing;
  if not found then return false; end if;
  -- Nine quadrillion is as far as a browser can count.
  update public.kist_wallets set credits = least(9000000000000000, credits + p_amount) where user_id = p_user;
  return true;
end $$;

-- Staking: costs credits and counts for the level.
drop function if exists public.kist__stake(uuid, integer, text, text, jsonb, integer);
create or replace function public.kist__stake(p_user uuid, p_amount bigint, p_why text, p_ref text, p_more jsonb default null, p_net bigint default null) returns void
language plpgsql volatile set search_path = '' as $$
begin
  if public.kist__book(p_user, coalesce(p_net, -p_amount), p_why, p_ref, p_more) then update public.kist_wallets set wager = wager + p_amount where user_id = p_user; end if;
end $$;
-- Level n takes 100 x n x n staked.
create or replace function public.kist__level(p_wager bigint) returns integer
language sql immutable set search_path = '' as $$ select floor(sqrt(p_wager / 100.0))::int $$;
create or replace function public.kist__gain(p_user uuid, p_item text) returns boolean
language sql volatile set search_path = '' as $$
  insert into public.kist_inventory as v (user_id, item) values (p_user, p_item)
    on conflict (user_id, item) do update set count = v.count + 1, got_at = now() returning count > 1
$$;
-- Takes things away; false when there are not that many. What is gone is no longer worn.
create or replace function public.kist__lose(p_user uuid, p_item text, p_count integer) returns boolean
language plpgsql volatile set search_path = '' as $$
declare had integer;
begin
  select count into had from public.kist_inventory where user_id = p_user and item = p_item for update;
  if had is null or p_count is null or p_count < 1 or had < p_count then return false; end if;
  if had > p_count then update public.kist_inventory set count = count - p_count where user_id = p_user and item = p_item; return true; end if;
  delete from public.kist_inventory where user_id = p_user and item = p_item;
  update public.kist_outfits o set outfit = coalesce((select jsonb_object_agg(k, v) from jsonb_each(o.outfit) e(k, v) where v <> to_jsonb(p_item)), '{}') where o.user_id = p_user;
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
declare me uuid := public.duel__me(); b public.kist_boxes; w public.kist_wallets; it public.kist_items; got jsonb := '[]'; before jsonb; s public.kist_seeds; f double precision[];
begin
  select * into b from public.kist_boxes where id = p_box and not gone and kind <> 'level';
  if b.id is null or p_key is null or p_count is null or p_count not between 1 and 5 then return jsonb_build_object('error', 'invalid'); end if;
  w := public.kist__wallet(me);
  -- Asked again after a lost connection: the same answer, not a second box.
  select more into before from public.kist_ledger where user_id = me and why = 'box' and ref = p_key::text;
  if found then return before || jsonb_build_object('credits', w.credits); end if;
  if w.credits < b.price * p_count then return jsonb_build_object('error', 'poor'); end if;
  s := public.kist__next(me); f := public.kist__draw(s.server, s.client, s.nonce, p_count * 2);
  for i in 1..p_count loop
    it := public.kist__pull(b, f[i * 2 - 1], f[i * 2]);
    got := got || jsonb_build_array(jsonb_build_object('id', it.id, 'twice', public.kist__gain(me, it.id), 'back', 0));
  end loop;
  before := jsonb_build_object('box', b.id, 'name', b.name, 'got', got, 'back', 0, 'nonce', s.nonce, 'hash', public.kist__hash(s.server));
  perform public.kist__stake(me, b.price * p_count, 'box', p_key::text, before);
  update public.kist_boxes set opened = opened + p_count where id = b.id;
  return before || jsonb_build_object('credits', w.credits - b.price * p_count);
end $$;

-- Selling: { item: how many }, for the full value. Either everything goes, or nothing.
create or replace function public.kist_sell(p_items jsonb, p_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; r record; total bigint := 0;
begin
  if p_key is null or jsonb_typeof(p_items) is distinct from 'object' then return jsonb_build_object('error', 'invalid'); end if;
  w := public.kist__wallet(me);
  if exists (select 1 from public.kist_ledger where user_id = me and why = 'verkocht' and ref = p_key::text) then return jsonb_build_object('credits', w.credits); end if;
  begin
    for r in select e.key, case when e.value ~ '^[0-9]{1,6}$' then e.value::int end as n, i.value as worth from jsonb_each_text(p_items) e left join public.kist_items i on i.id = e.key order by e.key loop
      if r.worth is null or not public.kist__lose(me, r.key, r.n) then raise exception 'not_yours'; end if;
      total := total + r.worth::bigint * r.n;
    end loop;
    if total = 0 then raise exception 'not_yours'; end if;
    perform public.kist__book(me, total, 'verkocht', p_key::text, jsonb_build_object('items', p_items));
  exception when raise_exception then return jsonb_build_object('error', 'not_yours');
  end;
  return jsonb_build_object('credits', w.credits + total, 'got', total);
end $$;

/* The shop: ten things a day on the shelf for 105% of their value, the rest for 130% ------- */
create or replace function public.kist__shelf() returns text[]
language sql stable set search_path = '' as $$
  select array_agg(id) from (select id from public.kist_items where rarity > 1 order by md5(public.kist__today()::text || id), id limit 10) x
$$;
create or replace function public.kist__price(p_item public.kist_items) returns integer
language sql stable set search_path = '' as $$ select ceil(p_item.value * case when p_item.id = any(public.kist__shelf()) then 105 else 130 end / 100.0)::int $$;
create or replace function public.kist_buy(p_item text, p_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; it public.kist_items; cost integer;
begin
  select * into it from public.kist_items where id = p_item;
  if it.id is null or p_key is null then return jsonb_build_object('error', 'invalid'); end if;
  w := public.kist__wallet(me); cost := public.kist__price(it);
  if exists (select 1 from public.kist_ledger where user_id = me and why = 'gekocht' and ref = p_key::text) then return jsonb_build_object('credits', w.credits, 'item', it.id); end if;
  if w.credits < cost then return jsonb_build_object('error', 'poor'); end if;
  perform public.kist__book(me, -cost, 'gekocht', p_key::text, jsonb_build_object('item', it.id));
  perform public.kist__gain(me, it.id);
  return jsonb_build_object('credits', w.credits - cost, 'item', it.id);
end $$;

/* Boxes made by players: things that exist, with the chances they choose ------------------- */
create or replace function public.kist_box_make(p_name text, p_color text, p_items text[], p_weights integer[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); n integer := coalesce(cardinality(p_items), 0); worth double precision; title text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'); made text;
begin
  if n not between 2 and 24 or cardinality(p_weights) is distinct from n or char_length(title) not between 2 and 28 or p_color !~ '^#[0-9a-f]{6}$' or p_color is null
    or (select count(distinct x) from unnest(p_items) x) <> n or exists (select 1 from unnest(p_weights) x where x is null or x < 1) or (select sum(x::bigint) from unnest(p_weights) x) <> 100000 then return jsonb_build_object('error', 'invalid'); end if;
  select sum(i.value * x.w / 100000.0) into worth from unnest(p_items, p_weights) x(id, w) join public.kist_items i on i.id = x.id having count(*) = n;
  if worth is null then return jsonb_build_object('error', 'invalid'); end if;
  perform public.kist__wallet(me);
  if (select count(*) from public.kist_boxes where owner = me and not gone) >= 12 then return jsonb_build_object('error', 'full'); end if;
  made := 'u-' || left(public.kist__secret(), 10);
  insert into public.kist_boxes (id, kind, place, price, odds, items, weights, owner, name, color) values (made, 'own', 1000, greatest(1, ceil(worth / 0.95)), '{0,0,0,0,0,0}', p_items, p_weights, me, title, p_color);
  return jsonb_build_object('id', made);
end $$;
-- Battles that used it still need it, so it only disappears from sight.
create or replace function public.kist_box_drop(p_box text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.kist_boxes set gone = true where id = p_box and kind = 'own' and (owner = public.duel__me() or public.archive_is_admin());
  return case when found then jsonb_build_object('ok', true) else jsonb_build_object('error', 'not_found') end;
end $$;
create or replace function public.kist__box(b public.kist_boxes) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', b.id, 'kind', b.kind, 'price', b.price, 'odds', to_jsonb(b.odds), 'slots', to_jsonb(b.slots), 'items', to_jsonb(b.items), 'weights', to_jsonb(b.weights), 'name', b.name, 'color', b.color, 'opened', b.opened,
    'owner', b.owner, 'maker', (select username from public.profiles where id = b.owner)))
$$;

/* Levels: a reward for each, and a thing for every fifth ------------------------------------ */
create or replace function public.kist_level() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; level integer; top integer; sum integer; it public.kist_items; s public.kist_seeds; f double precision[]; b public.kist_boxes;
begin
  w := public.kist__wallet(me); level := w.claimed + 1; top := public.kist__level(w.wager);
  if top < level then return jsonb_build_object('error', 'already'); end if;
  -- With many waiting: everything up to the next thing in one go.
  if top - w.claimed > 5 then level := (w.claimed / 5 + 1) * 5; end if;
  select sum(20 + 2 * n) into sum from generate_series(w.claimed + 1, level) n;
  update public.kist_wallets set claimed = level where user_id = me;
  if level % 5 = 0 then
    select * into b from public.kist_boxes where id = case when level < 20 then 'level-1' when level < 50 then 'level-2' else 'level-3' end;
    s := public.kist__next(me); f := public.kist__draw(s.server, s.client, s.nonce, 2);
    it := public.kist__pull(b, f[1], f[2]);
    perform public.kist__gain(me, it.id);
  end if;
  perform public.kist__book(me, sum, 'level', level::text, jsonb_build_object('note', 'Level ' || level, 'item', it.id));
  return jsonb_strip_nulls(jsonb_build_object('level', level, 'sum', sum, 'item', it.id, 'credits', w.credits + sum, 'more', top - level));
end $$;

/* Seeds: look, and replace ------------------------------------------------------------------- */
create or replace function public.kist_seed() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); s public.kist_seeds := public.kist__seeds(me);
begin
  return jsonb_build_object('hash', public.kist__hash(s.server), 'client', s.client, 'nonce', s.nonce,
    'old', coalesce((select jsonb_agg(jsonb_build_object('server', x.server, 'client', x.client, 'nonce', x.nonce, 'hash', public.kist__hash(x.server), 'at', x.ended_at) order by x.id desc) from (select * from public.kist_seeds_old where user_id = me order by id desc limit 10) x), '[]'));
end $$;
create or replace function public.kist_seed_new(p_client text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); s public.kist_seeds := public.kist__seeds(me); mine text := left(regexp_replace(coalesce(p_client, ''), '[^A-Za-z0-9_-]', '', 'g'), 32);
begin
  -- A running game still hides things that follow from this seed.
  if to_regclass('public.huis_games') is not null then
    if exists (select 1 from public.huis_games where user_id = me) then return jsonb_build_object('error', 'running'); end if;
  end if;
  insert into public.kist_seeds_old (user_id, server, client, nonce) values (me, s.server, s.client, s.nonce);
  delete from public.kist_seeds_old where user_id = me and id < (select min(id) from (select id from public.kist_seeds_old where user_id = me order by id desc limit 50) x);
  update public.kist_seeds set server = public.kist__secret(), client = case when mine = '' then left(public.kist__secret(), 12) else mine end, nonce = 0, at = now() where user_id = me;
  return public.kist_seed();
end $$;

-- Everything you opened lately: which box, what it cost and what came out.
create or replace function public.kist_history() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', x.at, 'box', x.more->>'box', 'name', x.more->>'name', 'nonce', x.more->'nonce', 'hash', x.more->>'hash', 'got', x.more->'got', 'paid', (x.more->>'back')::int - x.amount) order by x.id desc), '[]')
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
    'loans', to_jsonb(coalesce(b.loans, array_fill(0::smallint, array[cardinality(b.users)]))), 'kept', to_jsonb(b.kept), 'hash', public.kist__hash(b.server), 'seed', case when b.status = 'done' then b.server end,
    -- What the boxes look like, for those that are gone or not on the page.
    'kit', (select jsonb_object_agg(k.id, public.kist__box(k)) from public.kist_boxes k where k.id = any(b.boxes)),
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

-- What somebody pays with a loan: with 90% borrowed a tenth, rounded up. A win shrinks the same.
create or replace function public.kist__part(p_price integer, p_loan integer) returns integer
language sql immutable set search_path = '' as $$ select ceil(p_price::bigint * (100 - coalesce(p_loan, 0)) / 100.0)::int $$;
-- Everybody gets their money back.
create or replace function public.kist__cancel(p_id uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare b public.kist_battles; u record;
begin
  update public.kist_battles set status = 'gone' where id = p_id and status = 'lobby' returning * into b;
  if b.id is null then return; end if;
  for u in select x, i from unnest(b.users) with ordinality q(x, i) where x is not null order by x loop
    perform public.kist__book(u.x, public.kist__part(b.price, b.loans[u.i]), 'battle-terug', b.id || ':' || public.duel__now());
    update public.kist_wallets set wager = greatest(0, wager - public.kist__part(b.price, b.loans[u.i])) where user_id = u.x;
  end loop;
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
  alive boolean[] := array_fill(true, array[b.sides::int]); fallen jsonb := '[]'; falls integer; side integer; s integer; winner integer; weight double precision[]; total double precision; roll double precision; pay integer[]; best integer[]; people integer; share integer; client text; f double precision[];
begin
  -- The seed was fixed when the battle was made; who takes part is the other half. Round r uses
  -- nonce r (two numbers per seat), a tie in it 1000 + r, a tie at the end 2000, the coin or wheel 2001.
  b.server := coalesce(b.server, public.kist__secret());
  client := b.id || ':' || (select string_agg(coalesce(u::text, 'bot'), ',' order by i) from unnest(b.users) with ordinality q(u, i));
  for r in 1..rounds loop
    f := public.kist__draw(b.server, client, r, seats * 2);
    select * into box from public.kist_boxes where id = b.boxes[r];
    line := '[]'; this := array_fill(0, array[b.sides::int]);
    for s in 1..seats loop
      it := public.kist__pull(box, f[s * 2 - 1], f[s * 2]); side := (s - 1) / b.size + 1;
      line := line || to_jsonb(it.id); this[side] := this[side] + it.value; pot := pot + it.value;
    end loop;
    pulls := pulls || jsonb_build_array(line);
    if b.modes->>'terminal' = 'true' then score := this;
    else for i in 1..b.sides loop score[i] := score[i] + this[i]; end loop; end if;
    falls := null;
    if finale = 'reaper' and r > rounds - (b.sides - 1) then
      -- The lowest of this round falls (with Crazy the highest); a tie is drawn.
      f := public.kist__draw(b.server, client, 1000 + r, b.sides);
      select i into falls from generate_series(1, b.sides) i where alive[i] order by case when crazy then -this[i] else this[i] end, f[i] limit 1;
      alive[falls] := false;
    end if;
    fallen := fallen || to_jsonb(array[falls]);
  end loop;
  -- Best first; a tie is drawn.
  f := public.kist__draw(b.server, client, 2000, b.sides);
  select array_agg(i order by case when crazy then score[i] else -score[i] end, f[i]) into best from generate_series(1, b.sides) i;
  if b.modes->>'group' = 'true' then winner := 0;
  elsif finale = 'reaper' then winner := array_position(alive, true);
  elsif finale = 'coinflip' then winner := best[1 + floor((public.kist__draw(b.server, client, 2001, 1))[1] * 2)::int];
  elsif finale = 'jackpot' then
    -- A wheel: your share of it is your share of the value. With Crazy it is upside down.
    select array_agg(case when crazy then 1.0 / score[i] else score[i] end order by i) into weight from generate_series(1, b.sides) i;
    select sum(x) into total from unnest(weight) x;
    select array_agg(x / total order by o) into weight from unnest(weight) with ordinality q(x, o);
    roll := (public.kist__draw(b.server, client, 2001, 1))[1]; total := 0; winner := b.sides;
    for i in 1..b.sides loop total := total + weight[i]; if roll < total then winner := i; exit; end if; end loop;
  else winner := best[1]; end if;
  -- The winning side shares: in 2 vs 2 each gets half. Who borrowed gives that part back.
  people := case when winner = 0 then seats else b.size end; share := pot / people;
  select array_agg(case when winner = 0 or (k - 1) / b.size + 1 = winner then floor(share::bigint * (100 - coalesce(b.loans[k], 0)) / 100.0)::int else 0 end order by k) into pay from generate_series(1, seats) k;
  b.result := jsonb_strip_nulls(jsonb_build_object('pulls', pulls, 'scores', to_jsonb(score), 'winner', winner, 'pot', pot, 'share', share, 'pay', to_jsonb(pay),
    'pair', case when finale = 'coinflip' then to_jsonb(best[1:2]) end, 'chance', to_jsonb(weight), 'roll', case when finale = 'jackpot' then roll end)) || jsonb_build_object('fallen', fallen);
  b.status := 'done'; b.started_at := now();
  for s in select i from generate_series(1, seats) i where b.users[i] is not null and pay[i] > 0 order by b.users[i] loop
    perform public.kist__book(b.users[s], pay[s], 'battle-winst', b.id::text);
  end loop;
  return b;
end $$;
create or replace function public.kist__store(b public.kist_battles) returns void
language sql volatile set search_path = '' as $$
  update public.kist_battles set status = b.status, users = b.users, bots = b.bots, loans = b.loans, server = b.server, result = b.result, started_at = b.started_at where id = b.id
$$;
create or replace function public.kist__in_lobby(p_user uuid) returns uuid
language sql stable set search_path = '' as $$ select id from public.kist_battles where status = 'lobby' and users @> array[p_user] limit 1 $$;

drop function if exists public.kist_battle_make(text[], integer, integer, jsonb, boolean);
create or replace function public.kist_battle_make(p_boxes text[], p_sides integer, p_size integer, p_modes jsonb, p_private boolean, p_loan integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); w public.kist_wallets; b public.kist_battles; cost integer; rounds integer := coalesce(cardinality(p_boxes), 0); mine integer;
begin
  perform public.kist__sweep();
  if rounds not between 1 and 48 or p_loan is null or p_loan not between 0 and 90 or (p_sides, p_size) not in ((2, 1), (3, 1), (4, 1), (2, 2)) or p_sides is null or p_size is null then return jsonb_build_object('error', 'invalid'); end if;
  select sum(k.price) into cost from unnest(p_boxes) x join public.kist_boxes k on k.id = x and not k.gone and k.kind <> 'level' having count(*) = rounds;
  if cost is null then return jsonb_build_object('error', 'invalid'); end if;
  mine := public.kist__part(cost, p_loan);
  w := public.kist__wallet(me);
  if public.kist__in_lobby(me) is not null then return jsonb_build_object('error', 'busy'); end if;
  if w.credits < mine then return jsonb_build_object('error', 'poor'); end if;
  for attempt in 1..8 loop
    begin
      insert into public.kist_battles (code, is_private, host, sides, size, modes, boxes, price, users, bots, loans, server)
        values (public.party__code(), coalesce(p_private, false), me, p_sides, p_size, public.kist__modes(coalesce(p_modes, '{}'), p_sides, rounds), p_boxes, cost,
          array[me] || array_fill(null::uuid, array[p_sides * p_size - 1]), array_fill(false, array[p_sides * p_size]), array[p_loan::smallint] || array_fill(0::smallint, array[p_sides * p_size - 1]), public.kist__secret()) returning * into b;
      perform public.kist__stake(me, mine, 'battle', b.id || ':' || public.duel__now());
      return public.kist__mine(b, me);
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'try_again';
end $$;

drop function if exists public.kist_battle_join(uuid, text);
create or replace function public.kist_battle_join(p_battle uuid default null, p_code text default null, p_loan integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); b public.kist_battles; w public.kist_wallets; tries integer; seat integer; mine integer;
begin
  if p_loan is null or p_loan not between 0 and 90 then return jsonb_build_object('error', 'invalid'); end if;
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
  mine := public.kist__part(b.price, p_loan);
  if w.credits < mine then return jsonb_build_object('error', 'poor'); end if;
  -- The emptiest side first, so two friends face each other.
  select i into seat from generate_series(1, cardinality(b.users)) i where b.users[i] is null and not b.bots[i]
    order by (select count(*) from generate_series(1, cardinality(b.users)) k where (k - 1) / b.size = (i - 1) / b.size and (b.users[k] is not null or b.bots[k])), i limit 1;
  if seat is null then return jsonb_build_object('error', 'too_late'); end if;
  b.users[seat] := me;
  b.loans := coalesce(b.loans, array_fill(0::smallint, array[cardinality(b.users)])); b.loans[seat] := p_loan;
  perform public.kist__stake(me, mine, 'battle', b.id || ':' || public.duel__now());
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
declare me uuid := public.duel__me(); b public.kist_battles; seat integer;
begin
  select * into b from public.kist_battles where id = p_battle and users @> array[me] for update;
  if b.id is null or b.status <> 'lobby' then return jsonb_build_object('error', 'too_late'); end if;
  if b.host = me then perform public.kist__cancel(b.id); return jsonb_build_object('ok', true); end if;
  seat := array_position(b.users, me);
  perform public.kist__book(me, public.kist__part(b.price, b.loans[seat]), 'battle-terug', b.id || ':' || public.duel__now());
  update public.kist_wallets set wager = greatest(0, wager - public.kist__part(b.price, b.loans[seat])) where user_id = me;
  b.users[seat] := null; b.loans[seat] := 0;
  perform public.kist__store(b); perform public.kist__tell(b);
  return jsonb_build_object('ok', true);
end $$;

-- The winner may take finds out of the pot instead of credits: their value is paid back, up to
-- what was won. A find is its place in the film: (round - 1) x seats + seat - 1.
create or replace function public.kist_battle_keep(p_battle uuid, p_picks integer[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.duel__me(); b public.kist_battles; w public.kist_wallets; seats integer; won bigint; used bigint; cost bigint; got text[]; x text;
begin
  select * into b from public.kist_battles where id = p_battle and status = 'done' and users @> array[me] for update;
  if b.id is null then return jsonb_build_object('error', 'not_found'); end if;
  seats := cardinality(b.users); won := (b.result->'pay'->>(array_position(b.users, me) - 1))::bigint;
  if coalesce(cardinality(p_picks), 0) = 0 or p_picks && b.kept or (select count(distinct p) from unnest(p_picks) p where p between 0 and seats * cardinality(b.boxes) - 1) <> cardinality(p_picks) then return jsonb_build_object('error', 'invalid'); end if;
  select array_agg(i.id order by p), sum(i.value) into got, cost from unnest(p_picks) p join public.kist_items i on i.id = b.result->'pulls'->(p / seats)->>(p % seats);
  select coalesce(-sum(amount), 0) into used from public.kist_ledger where user_id = me and why = 'battle-houden' and more->>'battle' = b.id::text;
  if cost is null or used + cost > won then return jsonb_build_object('error', 'too_much'); end if;
  w := public.kist__wallet(me);
  if w.credits < cost then return jsonb_build_object('error', 'poor'); end if;
  perform public.kist__book(me, -cost, 'battle-houden', b.id || ':' || (select min(p) from unnest(p_picks) p), jsonb_build_object('battle', b.id));
  foreach x in array got loop perform public.kist__gain(me, x); end loop;
  update public.kist_battles set kept = kept || p_picks where id = b.id;
  return jsonb_build_object('ok', true, 'cost', cost, 'left', won - used - cost, 'kept', to_jsonb(b.kept || p_picks), 'credits', w.credits - cost);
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
  return jsonb_build_object('credits', w.credits, 'wager', w.wager, 'level', public.kist__level(w.wager), 'claimed', w.claimed, 'shelf', to_jsonb(public.kist__shelf()), 'daily', w.daily_on is distinct from public.kist__today(),
    'streak', case when w.daily_on >= public.kist__today() - 1 then w.streak else 0 end,
    'items', coalesce((select jsonb_agg(item order by got_at desc) from public.kist_inventory where user_id = me), '[]'),
    'counts', coalesce((select jsonb_object_agg(item, count) from public.kist_inventory where user_id = me), '{}'),
    'outfit', coalesce((select outfit from public.kist_outfits where user_id = me), '{}'),
    'boxes', (select jsonb_agg(public.kist__box(b) order by b.price, b.place) from public.kist_boxes b where b.kind = 'shop' and not b.gone),
    'own', coalesce((select jsonb_agg(public.kist__box(b) order by b.owner = me desc, b.opened desc, b.made_at desc) from (select * from public.kist_boxes where kind = 'own' and not gone order by owner = me desc, opened desc, made_at desc limit 60) b), '[]'),
    'earned', (select jsonb_object_agg(k, jsonb_build_array(public.kist__earned(me, k), public.kist__limit(k))) from unnest(array['potje', 'eindeloos', 'voetbal']) k),
    'ledger', coalesce((select jsonb_agg(to_jsonb(x)) from (select at, amount, why, more->>'box' as box, more->>'note' as note from public.kist_ledger where user_id = me and why <> 'huis' order by id desc limit 14) x), '[]'),
    'mine', public.kist__in_lobby(me),
    'battles', coalesce((select jsonb_agg(public.kist__battle(b) - 'result' order by b.created_at desc) from (select * from public.kist_battles where status = 'lobby' and not is_private and created_at > now() - interval '10 minutes' order by created_at desc limit 12) b), '[]'),
    -- Finished battles of others, to watch.
    'live', coalesce((select jsonb_agg(public.kist__battle(b) - 'result' - 'seed' - 'kit' order by b.started_at desc) from (select * from public.kist_battles where status = 'done' and not is_private and started_at > now() - interval '2 hours' order by started_at desc limit 10) b), '[]'),
    'past', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'sides', b.sides, 'size', b.size, 'modes', b.modes, 'price', public.kist__part(b.price, b.loans[array_position(b.users, me)]), 'at', b.started_at, 'pay', b.result->'pay'->(array_position(b.users, me) - 1)) order by b.started_at desc)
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

-- What was staked before there were levels still counts, once.
update public.kist_wallets w set wager = x.sum from (select user_id, -sum(amount) as sum from public.kist_ledger where why in ('box', 'battle') and amount < 0 group by user_id) x where x.user_id = w.user_id and w.wager = 0;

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
