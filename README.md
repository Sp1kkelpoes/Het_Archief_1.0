# Het Archief

GitHub Pages frontend met Supabase voor accounts, chat, afbeeldingen en gedeelde radio.

## 1. GitHub bestanden
Upload de volledige inhoud van deze map naar de root van je GitHub Pages repository:
- `index.html`
- `css/style.css`
- `js/config.js`
- `js/app.js`
- `supabase.sql` (alleen voor installatie, niet nodig op de website)

Maak daarnaast `music/` aan en plaats daar audio in. Onderliggende mappen zijn toegestaan.

## 2. Supabase instellen
1. Maak een project op https://supabase.com/.
2. Open SQL Editor, plak `supabase.sql` en voer uit.
3. Open Project Settings > API.
4. Kopieer Project URL en de `anon` / publishable key.
5. Vul ze in `js/config.js` in.
6. Vul ook je GitHub username en repositorynaam in.

Gebruik NOOIT de `service_role` key in de website. Alleen de anon/publishable key hoort in de browser.

## 3. E-mail login
Supabase Authentication > Providers > Email. Voor echte accounts is e-mailverificatie aanbevolen. Zet geen gedeelde demo-wachtwoorden op de site.

## 4. Eerste radio-start
De radio kan niet vanzelf een nummer starten zolang er nog geen huidige track is. Voeg muziek toe aan `music/`. Kies daarna in Supabase SQL Editor één bestaand pad en voer uit:

```sql
update public.radio_state
set current_path='music/jouw-nummer.mp3',
    status='playing',
    round_id=gen_random_uuid(),
    started_at=now()
where id=1;
```

Wanneer het nummer afgelopen is, opent de stemronde. Om de ronde af te sluiten en het meest gestemde nummer te starten, voer uit:

```sql
select public.archive_finish_voting();
```

Dit is bewust een eerste MVP: automatische stemronde-timer en beheerdersknoppen zijn nog niet toegevoegd. De radio-status en stemmen worden wel gedeeld en realtime bijgewerkt.

## 5. Belangrijke grenzen
- GitHub Pages is statische hosting; Supabase is nodig voor accounts, chat, afbeeldingen en synchronisatie.
- GitHub API heeft limieten; de bibliotheek wordt bij openen en daarna elke 5 minuten gescand.
- De browser moet het audioformaat ondersteunen. MP3 is de veiligste keuze.
- De browser moet geopend zijn om audio af te spelen. Autoplay kan door browserinstellingen worden geblokkeerd.
- Voor een openbare chat: voeg later moderatie, rate limits, rapporteren en verwijderfuncties toe. Deel geen privégegevens.
