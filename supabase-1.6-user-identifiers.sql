-- Het Archief 1.6: vaste, unieke accountcodes
-- Voer deze migratie één keer uit in Supabase SQL Editor.

begin;

alter table public.profiles add column if not exists public_id text;

create or replace function public.generate_profile_public_id()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate text;
  attempts integer := 0;
begin
  loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if not exists (select 1 from public.profiles where public_id = candidate) then
      return candidate;
    end if;
    attempts := attempts + 1;
    if attempts > 100 then
      raise exception 'Could not generate a unique profile code';
    end if;
  end loop;
end;
$$;

update public.profiles
set public_id = public.generate_profile_public_id()
where public_id is null;

alter table public.profiles alter column public_id set not null;
create unique index if not exists profiles_public_id_unique on public.profiles(public_id);

create or replace function public.ensure_profile_public_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    new.public_id := old.public_id;
  elsif new.public_id is null or new.public_id = '' then
    new.public_id := public.generate_profile_public_id();
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_assign_public_id on public.profiles;
create trigger profiles_assign_public_id
before insert on public.profiles
for each row execute function public.ensure_profile_public_id();

commit;
