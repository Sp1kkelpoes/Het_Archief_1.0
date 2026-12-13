-- Het Archief 1.5: banners en vrienden
-- Veilig opnieuw uitvoerbaar. Bestaande profielen en accounts blijven behouden.

begin;

alter table public.profiles
  add column if not exists banner_url text;

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friend_request_not_self check (sender_id <> receiver_id)
);

create unique index if not exists friend_requests_unique_pair
  on public.friend_requests (
    least(sender_id, receiver_id),
    greatest(sender_id, receiver_id)
  );

create index if not exists friend_requests_receiver_status_idx
  on public.friend_requests(receiver_id, status);
create index if not exists friend_requests_sender_status_idx
  on public.friend_requests(sender_id, status);

alter table public.friend_requests enable row level security;
revoke all on public.friend_requests from anon, authenticated;
grant select, insert, update, delete on public.friend_requests to authenticated;

drop policy if exists "Users read own friend requests" on public.friend_requests;
create policy "Users read own friend requests"
  on public.friend_requests for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "Users send friend requests" on public.friend_requests;
create policy "Users send friend requests"
  on public.friend_requests for insert to authenticated
  with check (auth.uid() = sender_id and status = 'pending' and sender_id <> receiver_id);

drop policy if exists "Receivers accept friend requests" on public.friend_requests;
create policy "Receivers accept friend requests"
  on public.friend_requests for update to authenticated
  using (auth.uid() = receiver_id and status = 'pending')
  with check (auth.uid() = receiver_id and status = 'accepted');

drop policy if exists "Either user removes friendship" on public.friend_requests;
create policy "Either user removes friendship"
  on public.friend_requests for delete to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('profile-banners','profile-banners',true,5242880,array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Profile banners public read" on storage.objects;
create policy "Profile banners public read"
  on storage.objects for select using (bucket_id = 'profile-banners');

drop policy if exists "Users upload own profile banner" on storage.objects;
create policy "Users upload own profile banner"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-banners' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update own profile banner" on storage.objects;
create policy "Users update own profile banner"
  on storage.objects for update to authenticated
  using (bucket_id = 'profile-banners' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'profile-banners' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete own profile banner" on storage.objects;
create policy "Users delete own profile banner"
  on storage.objects for delete to authenticated
  using (bucket_id = 'profile-banners' and (storage.foldername(name))[1] = auth.uid()::text);

do $$
begin
  alter publication supabase_realtime add table public.friend_requests;
exception when duplicate_object then null;
end $$;

commit;
