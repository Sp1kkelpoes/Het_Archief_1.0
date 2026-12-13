-- Het Archief 2.3: gedeelde muziekcovers (iedere ingelogde gebruiker mag covers wijzigen)
begin;

create table if not exists public.music_covers (
  path text primary key check (path like 'music/%' and length(path) <= 500),
  cover_url text not null,
  storage_path text not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.music_covers enable row level security;
drop policy if exists "Music covers are visible to everyone" on public.music_covers;
create policy "Music covers are visible to everyone"
  on public.music_covers for select to anon, authenticated using (true);
drop policy if exists "Authenticated users can add music covers" on public.music_covers;
create policy "Authenticated users can add music covers"
  on public.music_covers for insert to authenticated with check (auth.uid() = updated_by);
drop policy if exists "Authenticated users can replace music covers" on public.music_covers;
create policy "Authenticated users can replace music covers"
  on public.music_covers for update to authenticated using (true) with check (auth.uid() = updated_by);

grant select on public.music_covers to anon, authenticated;
grant insert, update on public.music_covers to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('music-covers','music-covers',true,5242880,array['image/png','image/jpeg','image/webp','image/gif'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Music covers are publicly readable" on storage.objects;
create policy "Music covers are publicly readable"
  on storage.objects for select to anon, authenticated using (bucket_id='music-covers');
drop policy if exists "Authenticated users can upload music covers" on storage.objects;
create policy "Authenticated users can upload music covers"
  on storage.objects for insert to authenticated with check (bucket_id='music-covers');
drop policy if exists "Authenticated users can replace music covers" on storage.objects;
create policy "Authenticated users can replace music covers"
  on storage.objects for update to authenticated using (bucket_id='music-covers') with check (bucket_id='music-covers');

commit;
