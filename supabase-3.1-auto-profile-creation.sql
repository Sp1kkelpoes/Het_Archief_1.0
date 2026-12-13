-- Het Archief: maak automatisch een profiel aan voor iedere nieuwe Auth-gebruiker.
-- Voer dit EENMALIG uit in Supabase Dashboard > SQL Editor.

create or replace function public.archive_create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, joined_at)
  values (new.id, 'Archiefgebruiker-' || substr(encode(gen_random_bytes(4), 'hex'), 1, 7), new.created_at)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists archive_on_auth_user_created on auth.users;

create trigger archive_on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.archive_create_profile_for_new_user();

-- Herstel ook bestaande Auth-accounts waarvoor het profiel ontbreekt.
insert into public.profiles (id, username, joined_at)
select u.id, 'Archiefgebruiker-' || substr(encode(gen_random_bytes(4), 'hex'), 1, 7), u.created_at
from auth.users as u
left join public.profiles as p on p.id = u.id
where p.id is null
on conflict (id) do nothing;
