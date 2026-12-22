-- Rechten aanscherpen. Toegepast op 2026-12-22 als migratie
-- tighten_profile_message_friend_permissions.
-- Verwijdert of wijzigt geen gegevens.

begin;

-- 1. profiles: elke ingelogde gebruiker kon de eigen rol op 'owner' zetten.
--    De site wijzigt profielen via security definer-functies en voegt alleen
--    (id, username, bio) rechtstreeks toe.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, username, bio) on public.profiles to authenticated;

-- 2. messages: een gebruiker kon een bericht plaatsen dat als GEM verschijnt.
--    De gem-chat-functie schrijft met de service role en valt hier buiten.
alter policy "Users send own messages" on public.messages
with check (
  auth.uid() = user_id
  and is_gem = false
  and not exists (
    select 1 from public.chat_mutes m
    where m.user_id = auth.uid() and m.muted_until > now()
  )
);

-- 3. friend_requests: de ontvanger kon bij accepteren de afzender herschrijven.
revoke update on public.friend_requests from anon, authenticated;
grant update (status, updated_at) on public.friend_requests to authenticated;

commit;

-- Terugdraaien (herstelt ook de lekken):
--   grant insert, update on public.profiles to authenticated;
--   grant update on public.friend_requests to authenticated;
--   en 'and is_gem = false' uit de policy halen.
