-- HET ARCHIEF 1.2.1 - gedeelde radio play/pauze
-- Veilig opnieuw uitvoerbaar. Bestaande gebruikers, profielen, berichten en stemmen blijven behouden.
begin;

alter table public.radio_state
  add column if not exists position_seconds double precision not null default 0;

-- Voeg 'paused' toe aan de bestaande statusbeperking.
alter table public.radio_state
  drop constraint if exists radio_state_status_check;

alter table public.radio_state
  add constraint radio_state_status_check
  check (status in ('idle', 'playing', 'paused', 'voting'));

create or replace function public.archive_set_radio_playback(
  p_action text,
  p_position_seconds double precision default 0
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  st public.radio_state%rowtype;
  safe_position double precision;
begin
  if auth.uid() is null then
    raise exception 'Log eerst in.' using errcode = '28000';
  end if;

  if p_action not in ('pause', 'resume') then
    raise exception 'Ongeldige radioactie.';
  end if;

  safe_position := greatest(0, least(coalesce(p_position_seconds, 0), 86400));

  select * into st
    from public.radio_state
   where id = 1
   for update;

  if not found or st.current_path is null then
    raise exception 'De radio heeft geen huidig nummer.';
  end if;

  if p_action = 'pause' then
    if st.status <> 'playing' then
      raise exception 'De gezamenlijke radio speelt momenteel niet.';
    end if;

    update public.radio_state
       set status = 'paused',
           position_seconds = safe_position,
           updated_at = clock_timestamp()
     where id = 1;
  else
    if st.status <> 'paused' then
      raise exception 'De gezamenlijke radio is niet gepauzeerd.';
    end if;

    update public.radio_state
       set status = 'playing',
           started_at = clock_timestamp() - (st.position_seconds * interval '1 second'),
           updated_at = clock_timestamp()
     where id = 1;
  end if;
end;
$$;

revoke all on function public.archive_set_radio_playback(text, double precision)
  from public, anon;
grant execute on function public.archive_set_radio_playback(text, double precision)
  to authenticated;

commit;
