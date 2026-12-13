-- Het Archief 3.3: maak standaardnamen veilig uniek, ook bij gelijktijdige registraties.
-- Voer deze migratie EENMALIG uit in Supabase SQL Editor.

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
  -- Een controle vooraf alleen is niet voldoende: twee gelijktijdige
  -- registraties kunnen dezelfde vrije naam kiezen. Vang de unieke-indexfout
  -- op en genereer dan een nieuwe code.
  loop
    candidate := 'Archiefgebruiker-' || substr(encode(gen_random_bytes(4), 'hex'), 1, 7);
    begin
      insert into public.profiles (id, username, joined_at)
      values (new.id, candidate, new.created_at)
      on conflict (id) do nothing;
      return new;
    exception
      when unique_violation then
        -- Alleen de username-index kan hier normaal botsen. Probeer opnieuw.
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
