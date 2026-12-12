-- HET ARCHIEF 1.2 - veilige radio/stemronde-upgrade
-- Voer dit bestand EENMALIG uit in Supabase SQL Editor op de bestaande 1.1-database.
-- Deze migratie verwijdert geen gebruikers, profielen, berichten, stemmen of bestanden.

begin;

-- Zorg dat de bestaande singleton-radio aanwezig blijft.
insert into public.radio_state (id) values (1) on conflict (id) do nothing;

-- De bestaande 1.1-tabel heeft al UNIQUE(round_id, user_id). Die constraint
-- blijft behouden en dwingt één stem per gebruiker per ronde af.

-- RPC-signatuur expliciet versiebeheer geven. De oude parameterloze open-RPC
-- wordt verwijderd zodat clients altijd het actuele rondnummer moeten meegeven.
drop function if exists public.archive_open_voting();

create or replace function public.archive_open_voting(p_round_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log eerst in.' using errcode = '28000';
  end if;

  -- Een stale browser kan geen stemronde voor een nieuw nummer openen.
  update public.radio_state
     set status = 'voting', updated_at = clock_timestamp()
   where id = 1
     and status = 'playing'
     and round_id = p_round_id;

  if not found then
    -- Idempotent bij gelijktijdige ended-events: alleen actieve ronde of
    -- reeds geopende ronde is toegestaan, zonder state terug te draaien.
    if not exists (
      select 1 from public.radio_state
       where id = 1 and status = 'voting' and round_id = p_round_id
    ) then
      raise exception 'De radio-ronde is gewijzigd of niet actief.';
    end if;
  end if;
end;
$$;

create or replace function public.archive_cast_vote(p_track_path text)
returns void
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

  select * into st
    from public.radio_state
   where id = 1
   for update;

  if not found or st.status <> 'voting' then
    raise exception 'Er is momenteel geen stemronde.';
  end if;
  if st.updated_at <= clock_timestamp() - interval '30 seconds' then
    raise exception 'De stemronde is gesloten.';
  end if;
  if p_track_path is null
     or length(p_track_path) > 500
     or p_track_path not like 'music/%'
     or p_track_path like '%..%'
     or position(chr(92) in p_track_path) > 0
  then
    raise exception 'Ongeldig muziekbestand.';
  end if;

  insert into public.radio_votes (round_id, user_id, track_path)
  values (st.round_id, auth.uid(), p_track_path);
exception
  when unique_violation then
    raise exception 'Je hebt in deze ronde al gestemd.' using errcode = '23505';
end;
$$;

create or replace function public.archive_finish_voting()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  st public.radio_state%rowtype;
  winner text;
begin
  if auth.uid() is null then
    raise exception 'Log eerst in.' using errcode = '28000';
  end if;

  select * into st
    from public.radio_state
   where id = 1
   for update;

  if not found or st.status <> 'voting' then
    raise exception 'Er is geen actieve stemronde.';
  end if;
  if st.updated_at > clock_timestamp() - interval '30 seconds' then
    raise exception 'De stemronde is nog bezig.' using errcode = 'P0001';
  end if;

  -- Deterministische gelijke-stand-regel: alfabetisch pad wint.
  select v.track_path
    into winner
    from public.radio_votes v
   where v.round_id = st.round_id
   group by v.track_path
   order by count(*) desc, v.track_path asc
   limit 1;

  -- Geen stemmen: speel het vorige nummer opnieuw.
  if winner is null then
    winner := st.current_path;
  end if;
  if winner is null then
    raise exception 'Er is nog geen nummer ingesteld voor de radio.';
  end if;

  -- De row lock maakt sluiten + volgende ronde atomair.
  update public.radio_state
     set current_path = winner,
         status = 'playing',
         round_id = gen_random_uuid(),
         started_at = clock_timestamp(),
         updated_at = clock_timestamp()
   where id = 1;

  return winner;
end;
$$;

revoke all on function public.archive_open_voting(uuid) from public, anon;
revoke all on function public.archive_cast_vote(text) from public, anon;
revoke all on function public.archive_finish_voting() from public, anon;
grant execute on function public.archive_open_voting(uuid) to authenticated;
grant execute on function public.archive_cast_vote(text) to authenticated;
grant execute on function public.archive_finish_voting() to authenticated;

-- De client mag alleen lezen; state-wijzigingen verlopen via beveiligde RPC's
-- of een handmatige beheeractie in de SQL Editor.
revoke insert, update, delete on public.radio_state from anon, authenticated;
grant select on public.radio_state to authenticated;

commit;
