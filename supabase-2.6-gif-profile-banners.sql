-- Het Archief 2.6: animated GIF profile banners
-- Run once in the Supabase SQL Editor.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('profile-banners','profile-banners',true,20971520,array['image/png','image/jpeg','image/gif','image/webp'])
on conflict (id) do update
set allowed_mime_types=excluded.allowed_mime_types,
    file_size_limit=greatest(storage.buckets.file_size_limit,excluded.file_size_limit);
