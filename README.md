# Het Archief

Spotify-geïnspireerde muziekwebsite met GitHub Pages en Supabase.

## Inhoud
- Accounts via Supabase Auth.
- Profielen met gebruikersnaam, profielfoto en bio.
- Community-pagina met openbare profielen.
- Chat met afbeeldingen en klikbare gebruikersprofielen.
- Online-aanwezigheid via Supabase Realtime.
- Persoonlijke muziekspeler met afspeel/pauze, vorig/volgend, voortgang en volume.
- Archief Radio met gedeelde track, stemrondes en automatische winnaar na 30 seconden.
- Muziekbibliotheek automatisch opgebouwd uit de map `music/`.

## Installeren / bijwerken

1. Pak de ZIP uit over je bestaande lokale `repo`-map en kies **Bestanden vervangen**.
2. Verwijder je bestaande `.git`-map niet. Die zit bewust niet in deze ZIP, zodat je Git-geschiedenis behouden blijft.
3. Behoud je eigen `js/config.js` met de bestaande Supabase URL, publishable key en GitHub-repositorygegevens.
4. Voeg muziek toe in `music/`. De GitHub Actions-workflow bouwt `music.json` automatisch opnieuw op.
5. Open Supabase SQL Editor:
   - **Bestaande database:** voer `supabase-upgrade.sql` één keer uit.
   - **Nieuwe database:** voer `supabase.sql` uit. Dit bestand bevat ook de upgrade.
6. Wacht tot GitHub Pages klaar is met publiceren en herlaad de website met Ctrl+F5.

Gebruik NOOIT de `service_role` key in de website. Alleen de publieke anon/publishable key hoort in `js/config.js`.

## Supabase URL-instellingen

Authentication > URL Configuration:
- Site URL: `https://sp1kkelpoes.github.io/Het_Archief_1.0/`
- Redirect URL: `https://sp1kkelpoes.github.io/Het_Archief_1.0/**`

Voor e-mailaccounts moet e-mailverificatie volgens je Supabase Auth-instellingen worden afgerond.

## Eerste radio-start

De radio heeft een startnummer nodig. Kies een bestand dat echt in `music/` staat en voer één keer in Supabase SQL Editor uit, met het juiste pad:

```sql
update public.radio_state
set current_path = 'music/jouw-nummer.mp3',
    status = 'playing',
    round_id = gen_random_uuid(),
    started_at = now(),
    updated_at = now()
where id = 1;
```

Daarna opent de stemronde wanneer het nummer eindigt. Na 30 seconden sluit de database de ronde en start de winnaar. Als niemand stemt, wordt het vorige nummer opnieuw gestart.

## Handig om te weten
- GitHub Pages host alleen de websitebestanden. Accounts, database, chat, aanwezigheid, stemmen en afbeeldingen lopen via Supabase.
- Je browser moet open blijven om live radio te horen.
- Browsers kunnen automatisch afspelen blokkeren. Klik dan zelf op de radio-afspeelknop.
- De persoonlijke speler is onafhankelijk van Archief Radio.
- Voor een openbare community zijn moderatie, rapporteren en rate limits goede vervolgstappen.
