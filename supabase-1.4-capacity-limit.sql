-- Het Archief 1.4: harde limiet op gelijktijdige ingelogde accounts
-- Veilig opnieuw uitvoerbaar. Bestaande accounts en content blijven behouden.
-- Voer dit bestand uit in Supabase SQL Editor VOORDAT de frontend-gate wordt geactiveerd.

begin;

create table if not exists public.site_admissions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen timestamptz not null default clock_timestamp()
);

alter table public.site_admissions enable row level security;
revoke all on public.site_admissions from anon, authenticated;

create or replace function public.archive_admit_user()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  active_count integer;
  max_users constant integer := 50;
begin
  if current_user_id is null then
    raise exception 'Log eerst in.' using errcode = '28000';
  end if;

  -- Serialiseer alle toelatingspogingen zodat twee bezoekers niet tegelijk
  -- de laatste vrije plek kunnen claimen.
  perform pg_catalog.pg_advisory_xact_lock(1948372, 1);

  -- Verwijder verlaten sessies. Een weggevallen browser wordt na 75 seconden vrijgegeven.
  delete from public.site_admissions
   where last_seen < clock_timestamp() - interval '75 seconds';

  -- Een reeds toegelaten account blijft binnen, ook als de limiet inmiddels vol is.
  update public.site_admissions
     set last_seen = clock_timestamp()
   where user_id = current_user_id;

  if found then
    select count(*)::integer into active_count from public.site_admissions;
    return jsonb_build_object('allowed', true, 'online', active_count, 'limit', max_users);
  end if;

  select count(*)::integer into active_count from public.site_admissions;

  if active_count >= max_users then
    return jsonb_build_object('allowed', false, 'online', active_count, 'limit', max_users);
  end if;

  insert into public.site_admissions(user_id, last_seen)
  values (current_user_id, clock_timestamp());

  select count(*)::integer into active_count from public.site_admissions;
  return jsonb_build_object('allowed', true, 'online', active_count, 'limit', max_users);
end;
$$;

create or replace function public.archive_release_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    delete from public.site_admissions where user_id = auth.uid();
  end if;
end;
$$;

revoke all on function public.archive_admit_user() from public, anon;
revoke all on function public.archive_release_user() from public, anon;
grant execute on function public.archive_admit_user() to authenticated;
grant execute on function public.archive_release_user() to authenticated;

commit;
