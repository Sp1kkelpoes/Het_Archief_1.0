-- Het Archief 3.2: unieke gebruikersnamen en standaardnamen met korte code
-- Voer deze migratie EENMALIG uit in Supabase SQL Editor.

begin;

-- Maak bestaande dubbele namen uniek voordat de case-insensitive index wordt aangemaakt.
with ranked as (
  select id, username,
         row_number() over (partition by lower(trim(username)) order by joined_at nulls last, id) as rn
  from public.profiles
)
update public.profiles p
   set username = 'Archiefgebruiker-' || substr(md5(p.id::text), 1, 7)
  from ranked r
 where p.id = r.id and r.rn > 1;

create unique index if not exists profiles_username_ci_unique
  on public.profiles (lower(trim(username)));

-- Nieuwe accounts krijgen altijd een unieke standaardnaam zoals Archiefgebruiker-6424aef.
create or replace function public.archive_create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  loop
    candidate := 'Archiefgebruiker-' || substr(encode(gen_random_bytes(4), 'hex'), 1, 7);
    exit when not exists (
      select 1 from public.profiles where lower(trim(username)) = lower(candidate)
    );
  end loop;

  insert into public.profiles (id, username, joined_at)
  values (new.id, candidate, new.created_at)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists archive_on_auth_user_created on auth.users;
create trigger archive_on_auth_user_created
  after insert on auth.users
  for each row execute function public.archive_create_profile_for_new_user();

-- Herstel accounts zonder profiel met dezelfde unieke naamopbouw.
do $$
declare
  account record;
  candidate text;
begin
  for account in
    select u.id, u.created_at
      from auth.users u
      left join public.profiles p on p.id = u.id
     where p.id is null
  loop
    loop
      candidate := 'Archiefgebruiker-' || substr(encode(gen_random_bytes(4), 'hex'), 1, 7);
      exit when not exists (
        select 1 from public.profiles where lower(trim(username)) = lower(candidate)
      );
    end loop;
    insert into public.profiles (id, username, joined_at)
    values (account.id, candidate, account.created_at)
    on conflict (id) do nothing;
  end loop;
end;
$$;

commit;
