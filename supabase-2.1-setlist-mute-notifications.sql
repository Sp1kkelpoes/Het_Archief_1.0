-- HET ARCHIEF 2.1 - setlist DELETE fix en automatische mute-meldingen
begin;

create or replace function public.archive_admin_radio_setlist(
  p_track_paths text[],
  p_available_tracks text[]
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  st public.radio_state%rowtype;
  requested_count integer;
  available_count integer;
begin
  if not public.archive_is_admin() then raise exception 'Alleen admins kunnen een gezamenlijke setlist starten.'; end if;
  if coalesce(cardinality(p_track_paths),0)<1 or cardinality(p_track_paths)>200 then
    raise exception 'Selecteer tussen 1 en 200 nummers.'; end if;
  if exists (
    select 1 from unnest(p_track_paths) p
    where p is null or p not like 'music/%' or length(p)>500
       or p like '%..%' or position(chr(92) in p)>0
  ) then raise exception 'De setlist bevat een ongeldig muziekbestand.'; end if;
  select count(*) into requested_count from unnest(p_track_paths);
  select count(distinct p) into available_count
    from unnest(p_track_paths) p
    where p = any(coalesce(p_available_tracks,'{}'::text[]));
  if available_count <> requested_count then
    raise exception 'Een of meer nummers staan niet (meer) in de muziekbibliotheek of zijn dubbel gekozen.';
  end if;

  select * into st from public.radio_state where id=1 for update;
  if not found then raise exception 'Radio-status ontbreekt.'; end if;

  -- Verwijder uitsluitend bestaande wachtrijregels.
  delete from public.radio_shuffle_queue where track_path is not null;
  update public.radio_state
     set current_path=p_track_paths[1],
         status='playing',
         round_id=gen_random_uuid(),
         started_at=clock_timestamp(),
         updated_at=clock_timestamp()
   where id=1;

  insert into public.radio_shuffle_queue(track_path,sort_order)
  select p, ord*1000
    from unnest(p_track_paths) with ordinality as tracks(p,ord)
   where ord>1;

  return jsonb_build_object('count',requested_count,'current_path',p_track_paths[1]);
end;
$$;

create or replace function public.archive_admin_mute_user(
  p_target_user_id uuid,
  p_minutes integer,
  p_reason text default ''
) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  target_role text;
  until_at timestamptz;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  if p_minutes < 1 or p_minutes > 1440 then raise exception 'Een mute moet tussen 1 minuut en 24 uur duren.'; end if;
  select role into target_role from public.profiles where id=p_target_user_id;
  if target_role is null then raise exception 'Gebruiker niet gevonden.'; end if;
  if target_role='owner' then raise exception 'De owner kan niet worden gemute.'; end if;
  if target_role='admin' and not public.archive_is_owner() then raise exception 'Alleen de owner kan een admin muten.'; end if;
  until_at := now() + make_interval(mins => p_minutes);
  insert into public.chat_mutes(user_id,muted_until,reason,muted_by)
  values(p_target_user_id,until_at,left(coalesce(p_reason,''),200),auth.uid())
  on conflict(user_id) do update
    set muted_until=excluded.muted_until,reason=excluded.reason,muted_by=excluded.muted_by,created_at=now();
  insert into public.notifications(user_id,kind,title,message)
  values(p_target_user_id,'moderation','Je bent gemute',
    'Je kunt tot ' || to_char(until_at at time zone 'Europe/Amsterdam','DD-MM-YYYY HH24:MI') ||
    ' niet chatten.' ||
    case when nullif(trim(coalesce(p_reason,'')),'') is not null
      then ' Reden: ' || left(trim(p_reason),200) else '' end);
  return until_at;
end $$;

create or replace function public.archive_admin_unmute_user(p_target_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  target_role text;
  was_muted boolean;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  select role into target_role from public.profiles where id=p_target_user_id;
  if target_role='owner' then raise exception 'De owner kan niet worden aangepast.'; end if;
  if target_role='admin' and not public.archive_is_owner() then raise exception 'Alleen de owner kan een admin beheren.'; end if;
  delete from public.chat_mutes where user_id=p_target_user_id returning true into was_muted;
  if coalesce(was_muted,false) then
    insert into public.notifications(user_id,kind,title,message)
    values(p_target_user_id,'moderation','Je mute is opgeheven','Je kunt weer berichten sturen in de chat.');
  end if;
end $$;

revoke all on function public.archive_admin_radio_setlist(text[],text[]) from public,anon;
grant execute on function public.archive_admin_radio_setlist(text[],text[]) to authenticated;
revoke all on function public.archive_admin_mute_user(uuid,integer,text) from public,anon;
grant execute on function public.archive_admin_mute_user(uuid,integer,text) to authenticated;
revoke all on function public.archive_admin_unmute_user(uuid) from public,anon;
grant execute on function public.archive_admin_unmute_user(uuid) to authenticated;
commit;
