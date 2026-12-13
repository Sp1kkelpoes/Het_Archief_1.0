-- HET ARCHIEF 1.3 - centrale echte shufflewachtrij
-- Eenmalig uitvoeren in Supabase SQL Editor. Bestaande radio_state blijft intact.
begin;

create table if not exists public.radio_shuffle_queue (
  id bigint generated always as identity primary key,
  track_path text not null unique,
  sort_order bigint not null
);
create index if not exists radio_shuffle_queue_order_idx
  on public.radio_shuffle_queue(sort_order);
alter table public.radio_shuffle_queue enable row level security;
revoke all on public.radio_shuffle_queue from public, anon, authenticated;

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

  delete from public.radio_shuffle_queue q
   where not (q.track_path = any(available))
      or q.track_path = st.current_path;

  insert into public.radio_shuffle_queue(track_path, sort_order)
  select p, 0
    from unnest(available) p
   where p is distinct from st.current_path
     and not exists (
       select 1 from public.radio_shuffle_queue q where q.track_path = p
     );
  get diagnostics added_count = row_count;

  -- Alleen bij nieuwe uploads of een lege cyclus herschikken.
  -- Bestaande resterende nummers worden dus niet bij elke poll opnieuw geschud.
  if added_count > 0 then
    with shuffled as (
      select id, row_number() over(order by random()) * 1000 as new_order
        from public.radio_shuffle_queue
    )
    update public.radio_shuffle_queue q
       set sort_order = shuffled.new_order
      from shuffled
     where q.id = shuffled.id;
  end if;

  -- Start een nieuwe cyclus zodra de vorige volledig op is.
  if not exists (select 1 from public.radio_shuffle_queue) and cardinality(available) > 0 then
    insert into public.radio_shuffle_queue(track_path, sort_order)
    select p, row_number() over(order by random()) * 1000
      from unnest(available) p
     where p is distinct from st.current_path;

    -- Bibliotheek met één enkel nummer: dat nummer mag opnieuw spelen.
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

drop function if exists public.archive_advance_radio(uuid, text);
create or replace function public.archive_advance_radio(p_expected_round_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  st public.radio_state%rowtype;
  next_path text;
begin
  if auth.uid() is null then
    raise exception 'Log eerst in.' using errcode = '28000';
  end if;

  select * into st from public.radio_state where id = 1 for update;
  if not found then raise exception 'Radio-status ontbreekt.'; end if;

  if st.status <> 'playing' or st.round_id is distinct from p_expected_round_id then
    return st.current_path;
  end if;

  select track_path into next_path
    from public.radio_shuffle_queue
   order by sort_order
   limit 1
   for update;

  if next_path is null then
    raise exception 'De shufflewachtrij is leeg. Vernieuw de wachtrij eerst.';
  end if;

  delete from public.radio_shuffle_queue where track_path = next_path;

  update public.radio_state
     set current_path = next_path,
         status = 'playing',
         round_id = gen_random_uuid(),
         started_at = clock_timestamp(),
         updated_at = clock_timestamp()
   where id = 1;

  return next_path;
end;
$$;

revoke all on function public.archive_get_shuffle_queue(text[]) from public, anon;
revoke all on function public.archive_advance_radio(uuid) from public, anon;
grant execute on function public.archive_get_shuffle_queue(text[]) to authenticated;
grant execute on function public.archive_advance_radio(uuid) to authenticated;

commit;
