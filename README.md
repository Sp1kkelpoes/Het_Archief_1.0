# Het Archief

Een Spotify-geïnspireerde muziekwebsite gebouwd met HTML, CSS, JavaScript, GitHub Pages en Supabase.

Het Archief combineert een persoonlijke muziekbibliotheek, een gezamenlijke automatische radio en een community met profielen en realtime chat.

**Live website:** https://sp1kkelpoes.github.io/Het_Archief_1.0/

## Functies

### 🎵 Muziekbibliotheek
- Centrale muziekbibliotheek op basis van `music.json`.
- Muziekbestanden worden rechtstreeks vanuit de GitHub-repository geladen.
- Automatisch opnieuw inlezen van de muziekbibliotheek iedere vijf minuten.
- Zoeken naar nummers.
- Persoonlijke muziekspeler met afspelen, pauzeren, vorige/volgende nummer, volume en voortgang.
- Persoonlijke muziek beïnvloedt de gezamenlijke radio niet.

### 📻 Archief Radio
- Eén gezamenlijke radio voor alle ingelogde gebruikers.
- Automatische willekeurige shuffle wanneer een nummer afgelopen is.
- Het huidige nummer wordt bij voorkeur uitgesloten van de volgende selectie.
- Geen stemrondes of handmatige nummerkeuze door gebruikers.
- Automatische synchronisatie tussen verschillende browsers.
- Synchronisatie van het huidige nummer en de afspeelpositie via de Supabase-serverklok.
- Realtime updates wanneer het volgende nummer wordt geselecteerd.
- De radio blijft lokaal per browser te dempen of hoorbaar te maken.
- De persoonlijke speler dempt automatisch het radio-geluid in dezelfde browser.

### 👥 Community en profielen
- Accountregistratie en inloggen.
- Google OAuth.
- Wachtwoordherstel via e-mail.
- Aanpasbare gebruikersnaam.
- Persoonlijke bio.
- Profielfoto uploaden.
- Openbare gebruikersprofielen.
- Gebruikers zoeken.
- Community-overzicht met online/offline-status.
- Eigen community-tags zoals `[SUPER]`, naast de bestaande `[ADMIN]`- en `[OWNER]`-labels.
- Beheerders kunnen tagkleuren, vooraf ingestelde gradients en eigen gradients met drie kleurstops en een instelbare hoek uitdelen.
- Online/offline-indicator als klein bolletje rechts onder op de profielfoto in de chat.

### 💬 Realtime chat
- Berichten versturen.
- Afbeeldingen delen.
- Profielfoto's en gebruikersnamen bij berichten.
- Online-status direct op de profielfoto, met een groene of grijze indicator.
- Tekstuele profiel-tags zonder extra badge-achtergrond, met lettergradients.
- Openbare profielen bekijken vanuit de chat.
- Realtime updates via Supabase.
- Maximaal 1500 tekens per bericht.
- Maximaal 5 MB per geüploade chatafbeelding.

### Community-tags en moderatie

Community-tags worden in `profiles.profile_tags` opgeslagen. Kleuren en gradientinstellingen staan apart in `profile_tag_colors` en `profile_tag_styles`. De functie `archive_admin_set_profile_tags` controleert server-side of de aanvrager admin of owner is. Alleen de owner kan de tags van admin- en owneraccounts wijzigen. Eigen gradients bevatten drie kleurstops en een hoek van 0 tot 360 graden.

## Technologie

| Onderdeel | Technologie |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Hosting | GitHub Pages |
| Database | Supabase PostgreSQL |
| Authenticatie | Supabase Auth |
| Realtime | Supabase Realtime |
| Afbeeldingen | Supabase Storage |
| Muziekopslag | GitHub repository |
| Muziekindex | music.json |

## Repositorystructuur

```text
Het_Archief_1.0/
│
├── index.html
├── README.md
├── favicon.svg
├── music.json
│
├── css/
│   └── style.css
│
├── js/
│   ├── app.js
│   └── config.js
│
├── music/
│   └── muziekbestanden
│
├── .github/
│   └── workflows/
│
└── supabase*.sql
```

`config.js` bevat de lokale configuratie en hoeft niet publiekelijk gedeeld te worden.

## Installatie en configuratie

### 1. GitHub Pages

1. Fork of clone deze repository.
2. Open de repository-instellingen op GitHub.
3. Ga naar Pages.
4. Stel de deploymentbron in op de `main`-branch en de root-directory.
5. De website wordt vervolgens gepubliceerd via GitHub Pages.

### 2. Supabase

Maak een Supabase-project aan en configureer de database.

Voor een nieuwe database gebruik je `supabase.sql` als basisschema.

Voor bestaande databases gebruik je de bijbehorende migraties. Voer niet zomaar het basisschema opnieuw uit op een bestaande installatie.

Beschikbare database-updates:

- `supabase-1.2-migration.sql`
- `supabase-1.2.1-radiofix.sql`
- `supabase-1.2.2-auto-radio.sql`
- `supabase-1.2.3-radio-sync.sql`
- `supabase-3.5-community-tags-watchroom-recovery.sql` (community-tagstijlen en herstel van afgelopen Watch Room-video's)

Controleer welke migraties al zijn uitgevoerd voordat je ze toepast. De migratie `supabase-3.5-community-tags-watchroom-recovery.sql` is bedoeld voor bestaande installaties die de eerdere Watch Room- en communitytabellen al hebben.

### 3. Configuratie

Maak lokaal `js/config.js` aan met je eigen instellingen:

```javascript
window.ARCHIVE_CONFIG = {
  SUPABASE_URL: "https://jouw-project.supabase.co",
  SUPABASE_ANON_KEY: "jouw-publishable-key",
  GITHUB_OWNER: "Sp1kkelpoes",
  GITHUB_REPO: "Het_Archief_1.0",
  GITHUB_BRANCH: "main",
  MUSIC_FOLDER: "music/"
};
```

Gebruik uitsluitend de Supabase publishable key (of legacy anon key). Zet nooit een service-role key in browsercode.

### 4. Authenticatie

Configureer in Supabase Authentication:

- E-mail en wachtwoord.
- E-mailbevestiging indien gewenst.
- Google OAuth.
- Site URL en toegestane redirect-URL's.

Gebruik voor de huidige GitHub Pages-installatie:

`https://sp1kkelpoes.github.io/Het_Archief_1.0/`

Google OAuth vereist daarnaast een correct ingestelde Google Cloud OAuth-client en Supabase callback-URL.

### 5. Muziek toevoegen

1. Upload nieuwe muziekbestanden naar de map `music/`.
2. Werk `music.json` bij met de juiste bestandsnamen en paden.
3. Commit en push de wijzigingen naar GitHub.
4. De website leest de bijgewerkte muziekbibliotheek automatisch opnieuw in.

De radio gebruikt dezelfde muziekbibliotheek voor de automatische shuffle.

## Hoe Archief Radio werkt

De gedeelde radio gebruikt `radio_state` in Supabase om bij te houden welk nummer momenteel wordt afgespeeld.

Wanneer een nummer afgelopen is:

1. Een actieve browser detecteert dat het nummer afgelopen is.
2. Er wordt willekeurig een volgend nummer uit de muziekbibliotheek gekozen.
3. De browser vraagt Supabase om de overgang uit te voeren.
4. PostgreSQL controleert de huidige radio-ronde en voorkomt dubbele overgangen.
5. De nieuwe track en starttijd worden centraal opgeslagen.
6. Andere browsers ontvangen de update via Supabase Realtime.
7. Alle luisteraars synchroniseren naar dezelfde afspeelpositie.

De database voorkomt dat meerdere browsers tegelijkertijd verschillende volgende nummers vastleggen.

**Belangrijk:** de radio is een gedeelde stream qua nummerkeuze en positie, niet qua lokaal geluidsvolume. Iedere gebruiker bepaalt zelf of de radio hoorbaar is.

Omdat de website op GitHub Pages draait, is er geen permanente server die zelfstandig JavaScript uitvoert. Het automatisch doorschakelen wordt daarom geactiveerd door een actieve browser. Als niemand online is wanneer een nummer eindigt, wordt het volgende nummer pas gekozen wanneer een gebruiker weer actief is.

## Beveiliging

- Supabase verzorgt authenticatie.
- Databasebewerkingen worden via Supabase uitgevoerd.
- Row Level Security (RLS) beschermt gebruikersgegevens.
- Gebruikers kunnen hun eigen profiel aanpassen.
- Uploads worden per gebruiker opgeslagen.
- Gebruik nooit geheime serverkeys in publieke JavaScript-bestanden.

## Project

Het Archief is een doorlopende ontwikkeling. De nadruk ligt op een gezamenlijke muziekervaring, automatische radio, een eigen muziekbibliotheek en een community.

Repository: https://github.com/Sp1kkelpoes/Het_Archief_1.0/

Website: https://sp1kkelpoes.github.io/Het_Archief_1.0/
