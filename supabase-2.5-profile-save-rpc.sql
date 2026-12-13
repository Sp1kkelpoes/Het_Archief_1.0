-- Het Archief 2.5: veilig eigen profiel opslaan zonder directe tabel-update
begin;

alter table public.profiles
  add column if not exists avatar_position text not null default '50% 50%',
  add column if not exists banner_position text not null default '50% 50%';

create or replace function public.archive_update_own_profile(
  p_username text,
  p_bio text,
  p_avatar_url text,
  p_banner_url text,
  p_avatar_position text,
  p_banner_position text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_profile public.profiles%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Je moet ingelogd zijn.';
  end if;
  if length(trim(coalesce(p_username,''))) < 1 or length(p_username) > 24 then
    raise exception 'Gebruikersnaam moet 1 tot 24 tekens bevatten.';
  end if;
  if length(coalesce(p_bio,'')) > 240 then
    raise exception 'Bio mag maximaal 240 tekens bevatten.';
  end if;
  if coalesce(p_avatar_position,'') !~ '^(100|[0-9]{1,2})% (100|[0-9]{1,2})%$'
     or coalesce(p_banner_position,'') !~ '^(100|[0-9]{1,2})% (100|[0-9]{1,2})%$' then
    raise exception 'Ongeldige uitsnedepositie.';
  end if;

  update public.profiles
     set username=trim(p_username),
         bio=coalesce(p_bio,''),
         avatar_url=nullif(p_avatar_url,''),
         banner_url=nullif(p_banner_url,''),
         avatar_position=p_avatar_position,
         banner_position=p_banner_position,
         updated_at=now()
   where id=auth.uid()
   returning * into updated_profile;

  if not found then
    raise exception 'Profiel niet gevonden.';
  end if;
  return to_jsonb(updated_profile);
end;
$$;

revoke all on function public.archive_update_own_profile(text,text,text,text,text,text) from public,anon;
grant execute on function public.archive_update_own_profile(text,text,text,text,text,text) to authenticated;

commit;
