-- Het Archief 3.3: maak standaardnamen veilig uniek, ook bij gelijktijdige registraties.
-- Voer deze bijgewerkte migratie opnieuw uit in Supabase SQL Editor.

begin;

create or replace function public.archive_create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  -- Gebruik de ingebouwde PostgreSQL UUID-generator. gen_random_bytes()
  -- vereist pgcrypto en is niet in iedere Supabase-installatie beschikbaar
  -- via de lege search_path van deze security-definerfunctie.
  loop
    candidate := 'Archiefgebruiker-' ||
      substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 7);
    begin
      insert into public.profiles (id, username, joined_at)
      values (new.id, candidate, new.created_at)
      on conflict (id) do nothing;
      return new;
    exception
      when unique_violation then
        -- Bij een naamconflict een nieuwe willekeurige code proberen.
        null;
    end;
  end loop;
end;
$$;

drop trigger if exists archive_on_auth_user_created on auth.users;
create trigger archive_on_auth_user_created
  after insert on auth.users
  for each row execute function public.archive_create_profile_for_new_user();

commit;
