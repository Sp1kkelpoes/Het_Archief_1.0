-- HET ARCHIEF 3.4 - behoud de bestaande volgorde van de radio-wachtrij
-- Uitvoeren in Supabase SQL Editor na de bestaande radio-shuffle migraties.
begin;

create or replace function public.archive_get_shuffle_queue(p_available_tracks text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  st public.radio_state%rowtype;
  available text[];
  added_count integer := 0;
  last_order bigint := 0;
  result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Log eerst in.' using errcode = '28000';
  end if;

  select coalesce(array_agg(distinct p order by p), array[]::text[])
    into available
    from unnest(coalesce(p_available_tracks, array[]::text[])) p
   where p like 'music/%'
     and length(p) <= 500
     and p not like '%..%'
     and position(chr(92) in p) = 0;

  select * into st from public.radio_state where id = 1 for update;
  if not found then raise exception 'Radio-status ontbreekt.'; end if;

  -- Verwijder alleen nummers die niet meer bestaan of nu afspelen.
  delete from public.radio_shuffle_queue q
   where not (q.track_path = any(available))
      or q.track_path = st.current_path;

  -- Nieuwe muzieknummers komen achteraan. De bestaande wachtrij blijft
  -- exact in dezelfde volgorde staan en wordt dus niet opnieuw geschud.
  select coalesce(max(sort_order), 0)
    into last_order
    from public.radio_shuffle_queue;

  insert into public.radio_shuffle_queue(track_path, sort_order)
  select p, last_order + row_number() over(order by random()) * 1000
    from unnest(available) p
   where p is distinct from st.current_path
     and not exists (
       select 1 from public.radio_shuffle_queue q where q.track_path = p
     );
  get diagnostics added_count = row_count;

  -- Alleen wanneer de hele cyclus op is, wordt een nieuwe shuffle gemaakt.
  if not exists (select 1 from public.radio_shuffle_queue)
     and cardinality(available) > 0 then
    insert into public.radio_shuffle_queue(track_path, sort_order)
    select p, row_number() over(order by random()) * 1000
      from unnest(available) p
     where p is distinct from st.current_path;

    -- Bibliotheek met één nummer: dat nummer mag opnieuw spelen.
    if not exists (select 1 from public.radio_shuffle_queue) then
      insert into public.radio_shuffle_queue(track_path, sort_order)
      values (available[1], 1000)
      on conflict (track_path) do nothing;
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('path', q.track_path)
                            order by q.sort_order), '[]'::jsonb)
    into result
    from (
      select track_path, sort_order
        from public.radio_shuffle_queue
       order by sort_order
       limit 10
    ) q;

  return jsonb_build_object(
    'current_path', st.current_path,
    'up_next', (select jsonb_build_object('path', track_path)
                  from public.radio_shuffle_queue order by sort_order limit 1),
    'queue', result
  );
end;
$$;

revoke all on function public.archive_get_shuffle_queue(text[]) from public, anon;
grant execute on function public.archive_get_shuffle_queue(text[]) to authenticated;

commit;
