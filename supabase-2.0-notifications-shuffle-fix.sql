-- HET ARCHIEF 2.0 - notificaties en veilige shuffle reset
begin;

-- Supabase SQL editor waarschuwt voor DELETE zonder WHERE. Beperk de reset
-- expliciet tot geldige queue-rijen; track_path is NOT NULL in de tabel.
create or replace function public.archive_admin_radio_reshuffle(p_available_tracks text[])
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  st public.radio_state%rowtype;
  available text[];
begin
  if not public.archive_is_admin() then raise exception 'Alleen admins kunnen de shuffle opnieuw randomizen.'; end if;
  select * into st from public.radio_state where id=1 for update;
  if not found then raise exception 'Radio-status ontbreekt.'; end if;
  select coalesce(array_agg(distinct p), '{}') into available
  from unnest(coalesce(p_available_tracks,'{}'::text[])) p
  where p like 'music/%' and length(p)<=500 and p not like '%..%' and position(chr(92) in p)=0;
  delete from public.radio_shuffle_queue where track_path is not null;
  insert into public.radio_shuffle_queue(track_path,sort_order)
  select p,row_number() over(order by random())*1000
  from unnest(available) p where p is distinct from st.current_path;
  update public.radio_state set updated_at=clock_timestamp() where id=1;
  return jsonb_build_object('queued',(select count(*) from public.radio_shuffle_queue));
end $$;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'info' check (kind in ('info','profile','moderation','social','system')),
  title text not null,
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_created_idx
  on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.archive_notify_profile_name_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.username is distinct from new.username then
    insert into public.notifications(user_id,kind,title,message)
    values(new.id,'profile','Profielnaam gewijzigd',
      'Je gebruikersnaam is gewijzigd naar "' || left(new.username,24) || '".');
  elsif old.bio is distinct from new.bio
     or old.avatar_url is distinct from new.avatar_url
     or old.banner_url is distinct from new.banner_url
     or old.profile_tags is distinct from new.profile_tags then
    insert into public.notifications(user_id,kind,title,message)
    values(new.id,'profile','Profiel bijgewerkt',
      'Je bio, profielfoto, banner of profieltags zijn bijgewerkt.');
  end if;
  return new;
end $$;

drop trigger if exists archive_profile_name_notification on public.profiles;
create trigger archive_profile_name_notification
after update of username,bio,avatar_url,banner_url,profile_tags on public.profiles
for each row execute function public.archive_notify_profile_name_change();

-- Admins/owner kunnen een account een gerichte melding sturen, bijvoorbeeld
-- wanneer een mute wordt opgelegd. De frontend mag dit niet zelf autoriseren.
create or replace function public.archive_admin_notify_user(
  p_target_user_id uuid,
  p_kind text,
  p_title text,
  p_message text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare new_id uuid;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  if p_kind not in ('info','profile','moderation','social','system') then raise exception 'Ongeldig meldingstype.'; end if;
  if p_title is null or length(trim(p_title))=0 or length(p_title)>100 then raise exception 'Ongeldige titel.'; end if;
  if p_message is null or length(trim(p_message))=0 or length(p_message)>500 then raise exception 'Ongeldig bericht.'; end if;
  insert into public.notifications(user_id,kind,title,message)
  select p_target_user_id,p_kind,trim(p_title),trim(p_message)
  where exists(select 1 from public.profiles where id=p_target_user_id)
  returning id into new_id;
  if new_id is null then raise exception 'Gebruiker niet gevonden.'; end if;
  return new_id;
end $$;

grant select, update on public.notifications to authenticated;
grant execute on function public.archive_admin_notify_user(uuid,text,text,text) to authenticated;
commit;
