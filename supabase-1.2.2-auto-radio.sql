-- HET ARCHIEF 1.2.2 - altijd doorspelende automatische shuffle
-- Voer dit EENMALIG uit in Supabase SQL Editor. Veilig opnieuw uitvoeren.
begin;

-- Verwijder de oude gedeelde pauze-RPC: de radio mag niet meer centraal pauzeren.
drop function if exists public.archive_set_radio_playback(text, double precision);

-- Herstel een eventueel achtergebleven pauze-/stemronde-status naar playing.
update public.radio_state
   set status = 'playing',
       started_at = clock_timestamp(),
       updated_at = clock_timestamp()
 where id = 1
   and current_path is not null
   and status in ('paused', 'voting');

create or replace function public.archive_advance_radio(
  p_expected_round_id uuid,
  p_next_track_path text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  st public.radio_state%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Log eerst in.' using errcode = '28000';
  end if;
  if p_next_track_path is null
     or length(p_next_track_path) > 500
     or p_next_track_path not like 'music/%'
     or p_next_track_path like '%..%'
     or position(chr(92) in p_next_track_path) > 0 then
    raise exception 'Ongeldig muziekbestand.';
  end if;

  select * into st from public.radio_state where id = 1 for update;
  if not found then raise exception 'Radio-status ontbreekt.'; end if;

  -- Slechts één luisteraar kan de huidige ronde doorschuiven.
  -- Andere clients krijgen de reeds bijgewerkte status terug via Realtime.
  if st.status <> 'playing' or st.round_id is distinct from p_expected_round_id then
    return st.current_path;
  end if;

  update public.radio_state
     set current_path = p_next_track_path,
         status = 'playing',
         round_id = gen_random_uuid(),
         started_at = clock_timestamp(),
         updated_at = clock_timestamp()
   where id = 1;
  return p_next_track_path;
end;
$$;

revoke all on function public.archive_advance_radio(uuid, text) from public, anon;
grant execute on function public.archive_advance_radio(uuid, text) to authenticated;
commit;
