-- HET ARCHIEF 2.0 - herstel setlist RPC search_path en admin-check
-- Voer uit NA supabase-1.9-radio-setlists-tag-colors.sql.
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
  if not public.archive_is_admin() then
    raise exception 'Alleen admins kunnen een gezamenlijke setlist starten.';
  end if;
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
revoke all on function public.archive_admin_radio_setlist(text[],text[]) from public,anon;
grant execute on function public.archive_admin_radio_setlist(text[],text[]) to authenticated;
