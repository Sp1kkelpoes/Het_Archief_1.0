-- HET ARCHIEF: Supabase SQL
-- Plak dit in Supabase Dashboard > SQL Editor > New query en voer uit.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default 'Archiefgebruiker' check (char_length(username) between 1 and 24),
  avatar_url text,
  updated_at timestamptz not null default now()
);
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 1500),
  image_url text,
  created_at timestamptz not null default now(),
  constraint message_not_empty check (char_length(content) > 0 or image_url is not null)
);
create table if not exists public.radio_state (
  id integer primary key check (id = 1),
  current_path text,
  status text not null default 'idle' check (status in ('idle','playing','voting')),
  round_id uuid not null default gen_random_uuid(),
  started_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.radio_state(id) values (1) on conflict (id) do nothing;

create table if not exists public.radio_votes (
  id bigint generated always as identity primary key,
  round_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  track_path text not null,
  created_at timestamptz not null default now(),
  unique(round_id,user_id)
);

alter table public.profiles enable row level security;
alter table public.messages enable row level security;
alter table public.radio_state enable row level security;
alter table public.radio_votes enable row level security;

drop policy if exists "Profiles readable" on public.profiles;
create policy "Profiles readable" on public.profiles for select to authenticated using (true);
drop policy if exists "Users create own profile" on public.profiles;
create policy "Users create own profile" on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Authenticated read messages" on public.messages;
create policy "Authenticated read messages" on public.messages for select to authenticated using (true);
drop policy if exists "Users send own messages" on public.messages;
create policy "Users send own messages" on public.messages for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users delete own messages" on public.messages;
create policy "Users delete own messages" on public.messages for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Authenticated read radio" on public.radio_state;
create policy "Authenticated read radio" on public.radio_state for select to authenticated using (true);
drop policy if exists "Authenticated read votes" on public.radio_votes;
create policy "Authenticated read votes" on public.radio_votes for select to authenticated using (true);

create or replace function public.archive_cast_vote(p_track_path text)
returns void language plpgsql security definer set search_path = public as $$
declare st public.radio_state%rowtype;
begin
  if auth.uid() is null then raise exception 'Log eerst in.'; end if;
  select * into st from public.radio_state where id=1 for update;
  if st.status <> 'voting' then raise exception 'Er is momenteel geen stemronde.'; end if;
  if p_track_path is null or length(p_track_path)>500 or p_track_path not like 'music/%' then
    raise exception 'Ongeldig muziekbestand.';
  end if;
  insert into public.radio_votes(round_id,user_id,track_path)
  values(st.round_id,auth.uid(),p_track_path);
exception when unique_violation then
  raise exception 'Je hebt in deze ronde al gestemd.';
end $$;

-- Wordt aangeroepen zodra het nummer afgelopen is. Slechts de eerste browser
-- die dit aanroept opent de stemronde; volgende aanroepen veranderen niets.
create or replace function public.archive_open_voting()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.radio_state set status='voting',updated_at=now()
  where id=1 and status='playing';
end $$;

-- Eenvoudige MVP-afronding: sluit stemronde en kiest een winnaar.
-- Kan door een ingelogde gebruiker worden gestart via SQL/RPC na stemtijd.
create or replace function public.archive_finish_voting()
returns text language plpgsql security definer set search_path = public as $$
declare st public.radio_state%rowtype; winner text;
begin
  select * into st from public.radio_state where id=1 for update;
  if st.status <> 'voting' then raise exception 'Er is geen actieve stemronde.'; end if;
  select track_path into winner from public.radio_votes
  where round_id=st.round_id
  group by track_path order by count(*) desc, random() limit 1;
  if winner is null then
    winner := st.current_path;
  end if;
  update public.radio_state set current_path=winner,status='playing',
    round_id=gen_random_uuid(),started_at=now(),updated_at=now() where id=1;
  return winner;
end $$;

-- Alleen beheerders mogen de radio starten/doorzetten via SQL Editor.
-- Voor een eerste test kun je onderstaande update uitvoeren met een bestaand pad:
-- update public.radio_state set current_path='music/jouw-nummer.mp3',
-- status='playing', round_id=gen_random_uuid(), started_at=now() where id=1;

-- Storage buckets voor avatars en chat-afbeeldingen.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('avatars','avatars',true,3145728,array['image/png','image/jpeg','image/gif','image/webp'])
on conflict (id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('chat-images','chat-images',true,5242880,array['image/png','image/jpeg','image/gif','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Avatar images public read" on storage.objects;
create policy "Avatar images public read" on storage.objects for select using (bucket_id='avatars');
drop policy if exists "Users upload own avatar" on storage.objects;
create policy "Users upload own avatar" on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Users update own avatar" on storage.objects;
create policy "Users update own avatar" on storage.objects for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text) with check (bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists "Chat images public read" on storage.objects;
create policy "Chat images public read" on storage.objects for select using (bucket_id='chat-images');
drop policy if exists "Users upload chat images" on storage.objects;
create policy "Users upload chat images" on storage.objects for insert to authenticated with check (bucket_id='chat-images' and (storage.foldername(name))[1]=auth.uid()::text);

-- Realtime-publicatie: voeg tabellen toe als ze nog niet gepubliceerd zijn.
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.radio_state;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.radio_votes;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- HET ARCHIEF 1.1: profielbio's, rechten en betrouwbare stemrondes
-- Veilig opnieuw uitvoerbaar in Supabase SQL Editor.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '';

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_bio_length;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_bio_length CHECK (char_length(bio) <= 240);

-- Databaserechten voor ingelogde gebruikers.
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.messages TO authenticated;
GRANT SELECT ON public.radio_state TO authenticated;
GRANT SELECT ON public.radio_votes TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Stemmen: maximaal één stem per gebruiker per stemronde.
CREATE OR REPLACE FUNCTION public.archive_cast_vote(p_track_path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  st public.radio_state%rowtype;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Log eerst in.';
  END IF;

  SELECT * INTO st FROM public.radio_state WHERE id = 1 FOR UPDATE;

  IF NOT FOUND OR st.status <> 'voting' THEN
    RAISE EXCEPTION 'Er is momenteel geen stemronde.';
  END IF;

  IF p_track_path IS NULL OR length(p_track_path) > 500 OR p_track_path NOT LIKE 'music/%' THEN
    RAISE EXCEPTION 'Ongeldig muziekbestand.';
  END IF;

  INSERT INTO public.radio_votes(round_id, user_id, track_path)
  VALUES (st.round_id, auth.uid(), p_track_path);
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Je hebt in deze ronde al gestemd.';
END;
$$;

-- Alleen de eerste browser die dit uitvoert opent de stemronde.
CREATE OR REPLACE FUNCTION public.archive_open_voting()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.radio_state
  SET status = 'voting', updated_at = now()
  WHERE id = 1 AND status = 'playing';
END;
$$;

-- De database weigert de ronde vóór 30 seconden af te sluiten.
-- Meerdere bezoekers mogen dit proberen; door de row lock kiest maar één de winnaar.
CREATE OR REPLACE FUNCTION public.archive_finish_voting()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  st public.radio_state%rowtype;
  winner text;
BEGIN
  SELECT * INTO st FROM public.radio_state WHERE id = 1 FOR UPDATE;

  IF NOT FOUND OR st.status <> 'voting' THEN
    RAISE EXCEPTION 'Er is geen actieve stemronde.';
  END IF;

  IF st.updated_at > now() - interval '30 seconds' THEN
    RAISE EXCEPTION 'De stemronde is nog bezig.';
  END IF;

  SELECT track_path INTO winner
  FROM public.radio_votes
  WHERE round_id = st.round_id
  GROUP BY track_path
  ORDER BY count(*) DESC, random()
  LIMIT 1;

  IF winner IS NULL THEN
    winner := st.current_path;
  END IF;

  IF winner IS NULL THEN
    RAISE EXCEPTION 'Er is nog geen nummer ingesteld voor de radio.';
  END IF;

  UPDATE public.radio_state
  SET current_path = winner,
      status = 'playing',
      round_id = gen_random_uuid(),
      started_at = now(),
      updated_at = now()
  WHERE id = 1;

  RETURN winner;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_cast_vote(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.archive_open_voting() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.archive_finish_voting() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_cast_vote(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_open_voting() TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_finish_voting() TO authenticated;

INSERT INTO public.radio_state (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Profielen direct realtime verversen in de gebruikerslijst.
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END;
$$;
