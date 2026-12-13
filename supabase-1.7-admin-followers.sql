-- Het Archief 1.7: owner/admin rollen, chatmutes en volgers
-- Veilig opnieuw uitvoerbaar. Owner wordt gekoppeld aan accountcode 448984.

begin;

alter table public.profiles
  add column if not exists role text not null default 'user';

alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('user','admin','owner'));

do $$
declare owner_id uuid;
begin
  select id into owner_id from public.profiles where public_id = '448984' limit 1;
  if owner_id is null then
    raise exception 'Owner accountcode #448984 niet gevonden. Controleer eerst of migratie 1.6 is uitgevoerd.';
  end if;
  update public.profiles set role = 'user' where role = 'owner' and id <> owner_id;
  update public.profiles set role = 'owner' where id = owner_id;
end $$;

-- Voorkom dat gebruikers hun eigen rol via een profiel-update kunnen wijzigen.
revoke update on public.profiles from authenticated;
grant update (username,bio,avatar_url,banner_url,updated_at) on public.profiles to authenticated;

create or replace function public.archive_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role in ('admin','owner'));
$$;

create or replace function public.archive_is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'owner');
$$;

create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint user_follows_no_self check (follower_id <> following_id)
);
create index if not exists user_follows_following_idx on public.user_follows(following_id,created_at desc);
alter table public.user_follows enable row level security;
revoke all on public.user_follows from anon,authenticated;
grant select,insert,delete on public.user_follows to authenticated;
drop policy if exists "Authenticated can view follows" on public.user_follows;
create policy "Authenticated can view follows" on public.user_follows for select to authenticated using (true);
drop policy if exists "Users follow themselves" on public.user_follows;
create policy "Users follow themselves" on public.user_follows for insert to authenticated with check (auth.uid() = follower_id and follower_id <> following_id);
drop policy if exists "Users unfollow themselves" on public.user_follows;
create policy "Users unfollow themselves" on public.user_follows for delete to authenticated using (auth.uid() = follower_id);

create table if not exists public.chat_mutes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  muted_until timestamptz not null,
  reason text not null default '',
  muted_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
alter table public.chat_mutes enable row level security;
revoke all on public.chat_mutes from anon,authenticated;
grant select on public.chat_mutes to authenticated;
drop policy if exists "Users and admins can view chat mutes" on public.chat_mutes;
create policy "Users and admins can view chat mutes" on public.chat_mutes for select to authenticated
using (auth.uid() = user_id or public.archive_is_admin());

create or replace function public.archive_get_my_chat_mute()
returns timestamptz language sql stable security definer set search_path = public as $$
  select muted_until from public.chat_mutes where user_id = auth.uid() and muted_until > now();
$$;

create or replace function public.archive_admin_set_role(p_target_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare target_role text;
begin
  if not public.archive_is_owner() then raise exception 'Alleen de owner kan adminrollen beheren.'; end if;
  if p_role not in ('user','admin') then raise exception 'Ongeldige rol.'; end if;
  select role into target_role from public.profiles where id = p_target_user_id for update;
  if target_role is null then raise exception 'Gebruiker niet gevonden.'; end if;
  if target_role = 'owner' then raise exception 'De ownerrol kan niet worden aangepast.'; end if;
  update public.profiles set role = p_role, updated_at = now() where id = p_target_user_id;
end $$;

create or replace function public.archive_admin_mute_user(p_target_user_id uuid, p_minutes integer, p_reason text default '')
returns timestamptz language plpgsql security definer set search_path = public as $$
declare target_role text; until_at timestamptz;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  if p_minutes < 1 or p_minutes > 1440 then raise exception 'Een mute moet tussen 1 minuut en 24 uur duren.'; end if;
  select role into target_role from public.profiles where id = p_target_user_id;
  if target_role is null then raise exception 'Gebruiker niet gevonden.'; end if;
  if target_role = 'owner' then raise exception 'De owner kan niet worden gemute.'; end if;
  if target_role = 'admin' and not public.archive_is_owner() then raise exception 'Alleen de owner kan een admin muten.'; end if;
  until_at := now() + make_interval(mins => p_minutes);
  insert into public.chat_mutes(user_id,muted_until,reason,muted_by)
  values(p_target_user_id,until_at,left(coalesce(p_reason,''),200),auth.uid())
  on conflict(user_id) do update set muted_until=excluded.muted_until,reason=excluded.reason,muted_by=excluded.muted_by,created_at=now();
  return until_at;
end $$;

create or replace function public.archive_admin_unmute_user(p_target_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare target_role text;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  select role into target_role from public.profiles where id=p_target_user_id;
  if target_role='owner' then raise exception 'De owner kan niet worden aangepast.'; end if;
  if target_role='admin' and not public.archive_is_owner() then raise exception 'Alleen de owner kan een admin beheren.'; end if;
  delete from public.chat_mutes where user_id=p_target_user_id;
end $$;

create or replace function public.archive_admin_update_profile(
  p_target_user_id uuid,
  p_username text,
  p_bio text,
  p_avatar_url text,
  p_banner_url text
) returns void language plpgsql security definer set search_path = public as $$
declare target_role text;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  select role into target_role from public.profiles where id=p_target_user_id;
  if target_role is null then raise exception 'Gebruiker niet gevonden.'; end if;
  if target_role='owner' then raise exception 'Het ownerprofiel kan niet door admins worden aangepast.'; end if;
  if target_role='admin' and not public.archive_is_owner() then raise exception 'Alleen de owner kan adminprofielen aanpassen.'; end if;
  if length(trim(coalesce(p_username,''))) < 1 or length(p_username) > 24 or length(coalesce(p_bio,'')) > 240 then
    raise exception 'Gebruikersnaam of bio heeft een ongeldige lengte.';
  end if;
  update public.profiles set username=trim(p_username),bio=coalesce(p_bio,''),avatar_url=nullif(p_avatar_url,''),banner_url=nullif(p_banner_url,''),updated_at=now()
  where id=p_target_user_id;
end $$;

drop policy if exists "Users send own messages" on public.messages;
create policy "Users send own messages" on public.messages for insert to authenticated
with check (
  auth.uid() = user_id
  and not exists(select 1 from public.chat_mutes m where m.user_id=auth.uid() and m.muted_until > now())
);

grant execute on function public.archive_is_admin() to authenticated;
grant execute on function public.archive_is_owner() to authenticated;
grant execute on function public.archive_get_my_chat_mute() to authenticated;
grant execute on function public.archive_admin_set_role(uuid,text) to authenticated;
grant execute on function public.archive_admin_mute_user(uuid,integer,text) to authenticated;
grant execute on function public.archive_admin_unmute_user(uuid) to authenticated;
grant execute on function public.archive_admin_update_profile(uuid,text,text,text,text) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.user_follows;
exception when duplicate_object then null;
end $$;

commit;
