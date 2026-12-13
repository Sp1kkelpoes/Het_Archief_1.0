-- HET ARCHIEF 1.9 - gedeelde setlists en instelbare profiel-tagkleuren
-- Vereist de bestaande 1.3 shufflewachtrij en 1.8 community/admin-migratie.
begin;

alter table public.profiles
  add column if not exists profile_tag_colors jsonb not null default '{}'::jsonb;

create or replace function public.archive_admin_set_profile_tags(
  p_target_user_id uuid,
  p_tags text[],
  p_colors jsonb default '{}'::jsonb
) returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  cleaned text[];
  clean_colors jsonb := '{}'::jsonb;
  item record;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  if not exists(select 1 from public.profiles where id=p_target_user_id) then raise exception 'Gebruiker niet gevonden.'; end if;
  if exists(select 1 from public.profiles where id=p_target_user_id and role='owner') and not public.archive_is_owner() then
    raise exception 'Alleen de owner kan de owner beheren.';
  end if;
  if exists(select 1 from public.profiles where id=p_target_user_id and role='admin') and not public.archive_is_owner() then
    raise exception 'Alleen de owner kan adminprofielen beheren.';
  end if;

  select coalesce(array_agg(tag order by ord), '{}'::text[]) into cleaned
  from (
    select distinct on (lower(trim(raw))) left(trim(raw),24) as tag, ord
    from unnest(coalesce(p_tags,'{}'::text[])) with ordinality as x(raw,ord)
    where trim(raw) <> '' and length(trim(raw)) <= 24
    order by lower(trim(raw)), ord
  ) t;
  if cardinality(cleaned)>8 then raise exception 'Maximaal 8 tags per gebruiker.'; end if;

  if jsonb_typeof(coalesce(p_colors,'{}'::jsonb)) <> 'object' then
    raise exception 'Ongeldige tagkleuren.';
  end if;
  for item in select key,value from jsonb_each_text(coalesce(p_colors,'{}'::jsonb)) loop
    if item.key = any(cleaned) and item.value ~ '^#[0-9A-Fa-f]{6}$' then
      clean_colors := clean_colors || jsonb_build_object(item.key,item.value);
    elsif item.key = any(cleaned) then
      raise exception 'Ongeldige kleur voor tag %.', item.key;
    end if;
  end loop;

  update public.profiles
     set profile_tags=cleaned, profile_tag_colors=clean_colors, updated_at=now()
   where id=p_target_user_id;
  return cleaned;
end;
$$;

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
    raise exception 'Selecteer tussen 1 en 200 nummers.';
  end if;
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

  delete from public.radio_shuffle_queue;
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

revoke all on function public.archive_admin_set_profile_tags(uuid,text[],jsonb) from public,anon;
revoke all on function public.archive_admin_radio_setlist(text[],text[]) from public,anon;
grant execute on function public.archive_admin_set_profile_tags(uuid,text[],jsonb) to authenticated;
grant execute on function public.archive_admin_radio_setlist(text[],text[]) to authenticated;

commit;
