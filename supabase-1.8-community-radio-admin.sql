-- HET ARCHIEF 1.8 - community tags, profiel-cropping ondersteuning en radio-adminbeheer
begin;

alter table public.profiles
  add column if not exists profile_tags text[] not null default '{}';

create or replace function public.archive_admin_set_profile_tags(
  p_target_user_id uuid,
  p_tags text[]
) returns text[]
language plpgsql security definer set search_path = public as $$
declare cleaned text[];
declare target_role text;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  select role into target_role from public.profiles where id=p_target_user_id for update;
  if target_role is null then raise exception 'Gebruiker niet gevonden.'; end if;
  if target_role='owner' and not public.archive_is_owner() then
    raise exception 'Alleen de owner kan de owner beheren.';
  end if;
  if target_role='admin' and not public.archive_is_owner() then
    raise exception 'Alleen de owner kan adminprofielen beheren.';
  end if;
  select coalesce(array_agg(tag order by ord), '{}') into cleaned
  from (
    select distinct on (lower(trim(raw))) left(trim(raw),24) as tag, ord
    from unnest(coalesce(p_tags,'{}'::text[])) with ordinality as x(raw,ord)
    where trim(raw) <> '' and length(trim(raw)) <= 24
    order by lower(trim(raw)), ord
  ) t;
  if cardinality(cleaned)>8 then raise exception 'Maximaal 8 tags per gebruiker.'; end if;
  update public.profiles set profile_tags=cleaned,updated_at=now() where id=p_target_user_id;
  return cleaned;
end $$;

create or replace function public.archive_admin_radio_skip(p_expected_round_id uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare st public.radio_state%rowtype;
declare next_path text;
begin
  if not public.archive_is_admin() then raise exception 'Alleen admins kunnen de gezamenlijke radio overslaan.'; end if;
  select * into st from public.radio_state where id=1 for update;
  if not found then raise exception 'Radio-status ontbreekt.'; end if;
  if st.round_id is distinct from p_expected_round_id then return st.current_path; end if;
  select track_path into next_path from public.radio_shuffle_queue order by sort_order limit 1 for update;
  if next_path is null then raise exception 'De shufflewachtrij is leeg.'; end if;
  delete from public.radio_shuffle_queue where track_path=next_path;
  update public.radio_state set current_path=next_path,status='playing',
    round_id=gen_random_uuid(),started_at=clock_timestamp(),updated_at=clock_timestamp() where id=1;
  return next_path;
end $$;

create or replace function public.archive_admin_radio_reshuffle(p_available_tracks text[])
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare st public.radio_state%rowtype;
declare available text[];
begin
  if not public.archive_is_admin() then raise exception 'Alleen admins kunnen de shuffle opnieuw randomizen.'; end if;
  select * into st from public.radio_state where id=1 for update;
  if not found then raise exception 'Radio-status ontbreekt.'; end if;
  select coalesce(array_agg(distinct p), '{}') into available
  from unnest(coalesce(p_available_tracks,'{}'::text[])) p
  where p like 'music/%' and length(p)<=500 and p not like '%..%' and position(chr(92) in p)=0;
  delete from public.radio_shuffle_queue;
  insert into public.radio_shuffle_queue(track_path,sort_order)
  select p,row_number() over(order by random())*1000
  from unnest(available) p where p is distinct from st.current_path;
  return jsonb_build_object('queued',(select count(*) from public.radio_shuffle_queue));
end $$;

create or replace function public.archive_admin_radio_force_next(
  p_track_path text,
  p_available_tracks text[]
) returns text
language plpgsql security definer set search_path = '' as $$
declare st public.radio_state%rowtype;
declare available boolean;
declare min_order bigint;
begin
  if not public.archive_is_admin() then raise exception 'Alleen admins kunnen een nummer verplicht als volgende instellen.'; end if;
  if p_track_path is null or p_track_path not like 'music/%' or length(p_track_path)>500
     or p_track_path like '%..%' or position(chr(92) in p_track_path)>0 then
    raise exception 'Ongeldig muziekbestand.';
  end if;
  select * into st from public.radio_state where id=1 for update;
  if not found then raise exception 'Radio-status ontbreekt.'; end if;
  if st.current_path=p_track_path then raise exception 'Dit nummer speelt al.'; end if;
  select exists(select 1 from unnest(coalesce(p_available_tracks,'{}'::text[])) p where p=p_track_path) into available;
  if not available then raise exception 'Dit nummer staat niet (meer) in de muziekbibliotheek.'; end if;
  select coalesce(min(sort_order),0)-1000 into min_order from public.radio_shuffle_queue;
  insert into public.radio_shuffle_queue(track_path,sort_order) values(p_track_path,min_order)
  on conflict(track_path) do update set sort_order=excluded.sort_order;
  return p_track_path;
end $$;

revoke all on function public.archive_admin_set_profile_tags(uuid,text[]) from public,anon;
revoke all on function public.archive_admin_radio_skip(uuid) from public,anon;
revoke all on function public.archive_admin_radio_reshuffle(text[]) from public,anon;
revoke all on function public.archive_admin_radio_force_next(text,text[]) from public,anon;
grant execute on function public.archive_admin_set_profile_tags(uuid,text[]) to authenticated;
grant execute on function public.archive_admin_radio_skip(uuid) to authenticated;
grant execute on function public.archive_admin_radio_reshuffle(text[]) to authenticated;
grant execute on function public.archive_admin_radio_force_next(text,text[]) to authenticated;

commit;
