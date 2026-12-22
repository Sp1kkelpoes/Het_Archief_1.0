-- Rechten aanscherpen. Toegepast op 2026-12-22 als migratie
-- tighten_profile_message_friend_permissions.
-- Verwijdert of wijzigt geen gegevens.

begin;

-- 1. profiles: elke ingelogde gebruiker kon de eigen rol op 'owner' zetten.
--    De site wijzigt profielen via security definer-functies en voegt alleen
--    (id, username, bio) rechtstreeks toe.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, username, bio) on public.profiles to authenticated;

-- 2. messages: een gebruiker kon een bericht plaatsen dat als GEM verschijnt.
--    De gem-chat-functie schrijft met de service role en valt hier buiten.
alter policy "Users send own messages" on public.messages
with check (
  auth.uid() = user_id
  and is_gem = false
  and not exists (
    select 1 from public.chat_mutes m
    where m.user_id = auth.uid() and m.muted_until > now()
  )
);

-- 3. friend_requests: de ontvanger kon bij accepteren de afzender herschrijven.
revoke update on public.friend_requests from anon, authenticated;
grant update (status, updated_at) on public.friend_requests to authenticated;

commit;

-- Terugdraaien (herstelt ook de lekken):
--   grant insert, update on public.profiles to authenticated;
--   grant update on public.friend_requests to authenticated;
--   en 'and is_gem = false' uit de policy halen.

-- 2026-12-22: tighten_function_table_rights_fix_mentions_gem_mute (already applied).
-- Anonymous visitors may not execute any SECURITY DEFINER function; trigger functions
-- and generate_profile_public_id are not callable through the API at all.
do $mig$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname,
           p.prorettype = 'pg_catalog.trigger'::regtype as is_trigger,
           has_function_privilege('authenticated', p.oid, 'execute') as had_auth
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.is_trigger or f.proname = 'generate_profile_public_id' then
      execute format('revoke execute on function %s from authenticated', f.sig);
    elsif f.had_auth then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end
$mig$;

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- @mentions: escape every non-alphanumeric character in the username.
do $mig$
declare
  def text := pg_get_functiondef('public.archive_notify_chat_activity()'::regprocedure);
  old_part constant text := $s$'([^a-z0-9_])', E'\\\\1'$s$;
  new_part constant text := $s$'([^[:alnum:]_])', E'\\\\\\1'$s$;
begin
  if position(old_part in def) > 0 then
    execute replace(def, old_part, new_part);
  end if;
end
$mig$;

-- A muted user may not post through /gem either.
create or replace function public.archive_gem_consume_rate_limit(p_user_id uuid)
returns boolean language plpgsql security definer set search_path to 'public'
as $function$
declare allowed boolean;
begin
  if exists (select 1 from public.chat_mutes where user_id = p_user_id and muted_until > now()) then
    return false;
  end if;
  insert into public.gem_rate_limits(user_id, window_started_at, request_count)
  values (p_user_id, now(), 1)
  on conflict (user_id) do update
  set window_started_at = case
        when public.gem_rate_limits.window_started_at < now() - interval '1 minute' then now()
        else public.gem_rate_limits.window_started_at end,
      request_count = case
        when public.gem_rate_limits.window_started_at < now() - interval '1 minute' then 1
        else public.gem_rate_limits.request_count + 1 end;
  select request_count <= 5 into allowed from public.gem_rate_limits where user_id = p_user_id;
  return coalesce(allowed, false);
end;
$function$;
