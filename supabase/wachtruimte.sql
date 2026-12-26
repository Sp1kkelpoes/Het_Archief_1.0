-- Het Archief: how many people can be inside at once, and the queue for whoever comes after that.
-- Replaces the old fixed limit of 50. Safe to run again; it keeps the limit the owner chose.
--
-- Where 60 comes from: the free plan allows 200 open realtime connections and about 100 realtime messages a
-- second. Everybody uses one connection per open tab, and one chat message goes out once to everybody inside.
-- With 60 people, one message a second and one busy football match, that is about 60 + 40 messages a second.
begin;

create table if not exists public.site_admissions (user_id uuid primary key, last_seen timestamptz not null default now());
create table if not exists public.site_limits (id smallint primary key check (id = 1), max_users integer not null check (max_users between 2 and 180));
insert into public.site_limits values (1, 60) on conflict (id) do nothing;
-- Who stands in the queue, first come first served.
create table if not exists public.site_waiting (user_id uuid primary key references public.profiles(id) on delete cascade, since timestamptz not null default clock_timestamp(), last_seen timestamptz not null default clock_timestamp());
alter table public.site_admissions enable row level security;
alter table public.site_limits enable row level security;
alter table public.site_waiting enable row level security;
revoke all on public.site_admissions, public.site_limits, public.site_waiting from public, anon, authenticated;

-- Called when somebody comes in and every twenty seconds after that; in the queue every few seconds.
create or replace function public.archive_admit_user() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); most integer; inside integer; ahead integer; entered timestamptz; boss boolean := public.archive_is_admin();
begin
  if me is null then raise exception 'Log eerst in.' using errcode = '28000'; end if;
  -- One at a time, so two people never get the same last place.
  perform pg_catalog.pg_advisory_xact_lock(1948372, 1);
  delete from public.site_admissions where last_seen < clock_timestamp() - interval '75 seconds';
  delete from public.site_waiting where last_seen < clock_timestamp() - interval '3 minutes';
  select max_users into most from public.site_limits where id = 1;
  update public.site_admissions set last_seen = clock_timestamp() where user_id = me;
  if not found then
    select count(*) into inside from public.site_admissions;
    select since into entered from public.site_waiting where user_id = me;
    -- A browser in the background asks less often. It keeps its place, but nobody waits for it.
    select count(*) into ahead from public.site_waiting where user_id <> me and last_seen > clock_timestamp() - interval '25 seconds' and (entered is null or (since, user_id) < (entered, me));
    -- Admins and the owner always come in, also when it is full.
    if not boss and most - inside <= ahead then
      insert into public.site_waiting as w (user_id) values (me) on conflict (user_id) do update set last_seen = clock_timestamp();
      return jsonb_build_object('allowed', false, 'online', inside, 'limit', most, 'place', ahead + 1, 'waiting', (select count(*) from public.site_waiting));
    end if;
    insert into public.site_admissions (user_id, last_seen) values (me, clock_timestamp());
  end if;
  delete from public.site_waiting where user_id = me;
  return jsonb_build_object('allowed', true, 'online', (select count(*) from public.site_admissions), 'limit', most);
end $$;

-- Signing out frees the place at once.
create or replace function public.archive_leave_site() returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.site_admissions where user_id = auth.uid();
  delete from public.site_waiting where user_id = auth.uid();
end $$;

-- For the admin panel. Only the owner changes the number; whoever is inside stays inside.
create or replace function public.archive_site_busy(p_limit integer default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.' using errcode = '42501'; end if;
  if p_limit is not null then
    if not public.archive_is_owner() then raise exception 'Alleen de owner kan het maximum aanpassen.' using errcode = '42501'; end if;
    if p_limit not between 2 and 180 then raise exception 'Kies een aantal van 2 tot en met 180.'; end if;
    update public.site_limits set max_users = p_limit where id = 1;
  end if;
  return jsonb_build_object('online', (select count(*) from public.site_admissions where last_seen > clock_timestamp() - interval '75 seconds'), 'limit', (select max_users from public.site_limits where id = 1),
    'waiting', (select count(*) from public.site_waiting where last_seen > clock_timestamp() - interval '75 seconds'), 'owner', public.archive_is_owner());
end $$;

revoke all on function public.archive_admit_user(), public.archive_leave_site(), public.archive_site_busy(integer) from public, anon, authenticated;
grant execute on function public.archive_admit_user(), public.archive_leave_site(), public.archive_site_busy(integer) to authenticated;
commit;
