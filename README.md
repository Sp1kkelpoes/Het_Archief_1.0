# Het Archief

**Het Archief** is een zelfstandige, Spotify-geïnspireerde muziek- en communityomgeving. Het project draait om één centrale gedachte: muziek luisteren hoeft niet alleen iets individueels te zijn. Gebruikers kunnen hun eigen muziek ontdekken en afspelen, samen naar dezelfde radio luisteren en ondertussen contact houden binnen een eigen community.

**Live website:** https://sp1kkelpoes.github.io/Het_Archief_1.0/

---

## Het project in het kort

Het Archief brengt verschillende onderdelen samen in één omgeving:

- Een uitgebreide muziekbibliotheek met zoekfunctie en persoonlijke afspeelmogelijkheden.
- Een gezamenlijke radio die voor alle gebruikers dezelfde nummers en afspeelpositie deelt.
- Een community met accounts, persoonlijke profielen, volgers en online-status.
- Een realtime chat met afbeeldingen, reacties, vermeldingen en profielverwijzingen.
- Een Watch Room waarin gebruikers samen video's kunnen bekijken.
- Een Games-pagina met TEGENSLAG: 1 tegen 1 of 2 tegen 2 met mensen en bots, eigen regels, snelle duels en eindeloos spelen, met omroeper, cut-ins en een bemoeizuchtige duif (zie `docs/TEGENSLAG.md`). Ook te spelen tegen GEM (Gemini), die terugpraat.
- Voetbal in 3D: elf tegen elf met gewone regels, samen met vrienden, bots of GEM (zie `docs/VOETBAL.md`).
- Rewards: speelcredits verdienen, boxen openen, je voetballer en je TEGENSLAG-plaat aankleden, en battles (zie `docs/KIST.md`).
- Schizo-verslagen: verzonnen wedstrijdverslagen door Gemini (zie `docs/SCHIZO-VOETBAL.md`).
- Community- en beheerdersfuncties voor uploads, moderatie, instellingen en gebruikersbeheer.

De onderdelen zijn met elkaar verbonden, maar hebben ieder een eigen functie. De persoonlijke muziekspeler staat bijvoorbeeld los van de gezamenlijke radio. Zo kan iemand eigen muziek luisteren zonder de radio voor andere gebruikers te beïnvloeden.

## Muziekbibliotheek en persoonlijke speler

De muziekbibliotheek vormt de basis van de muziekervaring. Nummers worden centraal aangeboden en zijn doorzoekbaar op titel en artiest. Bij nummers kan bijbehorende coverafbeelding worden weergegeven.

Iedere gebruiker heeft daarnaast een persoonlijke speler. Daarmee kan de gebruiker:

- Nummers afspelen en pauzeren.
- Door de afspeellijst navigeren met vorige en volgende.
- De afspeelpositie aanpassen.
- Het lokale volume regelen.
- De speler inklappen of weer openen.

De persoonlijke speler werkt lokaal in de eigen browser. Het afspelen, pauzeren of aanpassen van het volume verandert dus niet de muziek of afspeelpositie van andere gebruikers.

## Archief Radio

Archief Radio is de gezamenlijke radio van Het Archief. Alle luisteraars krijgen dezelfde huidige track en dezelfde globale afspeelpositie te zien. De radio kiest automatisch volgende nummers uit de muziekbibliotheek via een shufflemechanisme.

De gedeelde radiostatus wordt centraal bijgehouden. Daardoor kunnen verschillende browsers zich op hetzelfde nummer en dezelfde positie synchroniseren. Realtime updates zorgen ervoor dat een wijziging bij andere luisteraars wordt doorgegeven.

Belangrijke eigenschappen:

- Eén gezamenlijke nummerkeuze voor alle luisteraars.
- Automatische shuffle en doorgang naar volgende nummers.
- Synchronisatie van nummer en afspeelpositie.
- Een lokale volumeregeling per gebruiker.
- De persoonlijke speler kan de radio alleen in de eigen browser dempen.
- Muziek toevoegen aan de bibliotheek kan de beschikbare selectie voor de radio uitbreiden.

De radio deelt dus de muziekkeuze en timing, niet het fysieke geluidsvolume. Iedere gebruiker bepaalt zelf wat er op het eigen apparaat hoorbaar is.

Omdat de website geen permanent draaiende mediaserver gebruikt, is de automatische overgang afhankelijk van een actieve browser die de radio kan bewaken. De centrale status wordt wel door de backend bewaard, zodat actieve luisteraars zich op dezelfde toestand kunnen afstemmen.

## Community en gebruikersprofielen

Het Archief heeft een eigen accountsysteem. Gebruikers kunnen een account aanmaken, inloggen en hun profiel naar eigen smaak aanpassen.

Profielen kunnen onder andere bestaan uit:

- Een unieke gebruikersnaam.
- Een persoonlijke bio.
- Een profielfoto en banner, inclusief ondersteunde GIF-afbeeldingen.
- Een profielpagina die andere communityleden kunnen bekijken.
- Volgers en gevolgde gebruikers.
- Een zichtbare online- of offline-status.
- Een registratiedatum en aanvullende profielinformatie.
- Persoonlijke community-tags.

Gebruikers kunnen andere leden opzoeken en vanuit verschillende onderdelen van de website hun profiel openen. Gebruikersnamen en profielidentiteit zijn bedoeld om accounts herkenbaar van elkaar te onderscheiden.

## Realtime chat

De chat brengt de community samen. Berichten worden realtime bijgewerkt, zodat gesprekken niet handmatig vernieuwd hoeven te worden.

De chat ondersteunt onder meer:

- Tekstberichten.
- Afbeeldingen delen.
- Reacties op of antwoorden op berichten.
- Vermeldingen van andere gebruikers met @gebruikersnaam.
- Klikbare gebruikersnamen en profielverwijzingen.
- Zichtbare profielafbeeldingen en online-indicatoren.
- Meldingen voor relevante sociale interacties.

De chat is gekoppeld aan de gebruikersprofielen. Daardoor zijn namen, profielfoto's en community-tags herkenbaar bij berichten.

## Watch Room

De Watch Room is bedoeld om samen video's te bekijken. Gebruikers kunnen video's delen via ondersteunde YouTube-links of directe videobestanden.

De gedeelde Watch Room-ervaring bevat functies zoals:

- Een gezamenlijke videoweergave.
- Een wachtrij voor video's.
- Synchronisatie tussen deelnemers.
- Een overzicht van aanwezige gebruikers.
- Een gezamenlijk skipmechanisme.
- Individuele lokale volumeregeling.

De Watch Room is een aparte kijkervaring. Wanneer deze actief is, wordt andere audio van de website lokaal stilgezet om te voorkomen dat radio- of persoonlijke muziek door de video heen speelt.

## Community-muziek en uploads

De community kan bijdragen aan de muziekbibliotheek door muziek aan te leveren via de daarvoor bedoelde uploadfunctie. De uploadomgeving is gericht op het verwerken van meerdere bestanden en het beheren van muzieknummers.

De muziekverwerking en de publieke muziekbibliotheek hebben ieder een eigen rol: de uploadfunctie handelt het aanleveren af, terwijl de muziekbibliotheek de beschikbare nummers presenteert aan de spelers en de radio.

Bijbehorende informatie, zoals bestandsnamen en covers, helpt om nummers herkenbaar te houden. De muziekbibliotheek en de gezamenlijke radio zijn op elkaar aangesloten, zodat nieuwe beschikbare muziek onderdeel kan worden van de selectie.

## Beheer en moderatie

Het Archief bevat aparte functies voor gebruikers met beheerdersrechten. Deze functies zijn bedoeld om de community overzichtelijk en beheersbaar te houden.

Afhankelijk van de toegekende rechten kunnen beheerders onder andere:

- Gebruikers opzoeken en beheren.
- Community-tags toekennen.
- Tagkleuren en tekststijlen instellen.
- Gebruikers tijdelijk dempen.
- Community-inhoud beheren.
- Radio-gerelateerde beheerfuncties gebruiken.

Owner- en adminrechten zijn niet hetzelfde. Gevoelige beheeracties worden aan de serverkant gecontroleerd, zodat een gewone gebruiker niet simpelweg via de interface beheerdersrechten kan uitvoeren.

## Meldingen en sociale interactie

Sociale gebeurtenissen kunnen meldingen opleveren, bijvoorbeeld wanneer iemand een gebruiker vermeldt of op een bericht reageert. De meldingen sluiten aan op de realtime onderdelen van de website, zodat relevante activiteit zichtbaar wordt zonder dat gebruikers voortdurend pagina's hoeven te verversen.

## Technische basis en architectuur

Het Archief bestaat uit een browsergerichte frontend met een aparte backend voor gegevens, accounts en realtimefunctionaliteit.

| Onderdeel | Technologie | Rol binnen Het Archief |
|---|---|---|
| Gebruikersinterface | HTML, CSS en JavaScript | De website, spelers en interactieve onderdelen |
| Websitehosting | GitHub Pages | Publiceren en aanbieden van de frontend |
| Database | Supabase PostgreSQL | Profielen, radiostatus en communitygegevens |
| Accounts | Supabase Auth | Registratie, inloggen en authenticatie |
| Realtime communicatie | Supabase Realtime | Live updates voor chat, radio en communityfuncties |
| Bestandsopslag | Supabase Storage | Gebruikersafbeeldingen en ondersteunde uploads |
| Muziekbibliotheek | GitHub-opslag en music.json | Muziekbestanden en de centrale muziekindeling |
| Serverlogica | Supabase-functies en databasefuncties | Gecontroleerde acties en backendverwerking |
| Automatisering | GitHub Actions | Geautomatiseerde taken rond het project |

### Hoe de onderdelen samenwerken

De frontend verzorgt de interface en de interactie in de browser. Supabase verzorgt de onderdelen waarvoor gedeelde, blijvende of beveiligde gegevens nodig zijn. De database bewaart bijvoorbeeld profielinformatie en de gedeelde radiostatus. Realtime-functionaliteit verspreidt wijzigingen naar andere actieve gebruikers.

Niet iedere actie wordt op dezelfde manier verwerkt. Lokale bediening, zoals het volume van de persoonlijke speler, blijft lokaal. Gedeelde acties, zoals een wijziging in de radiostatus of een nieuw chatbericht, worden via de backend verwerkt en kunnen bij andere gebruikers verschijnen.

Toegangsregels en server-side controles bepalen welke gegevens gebruikers mogen lezen of wijzigen. Dit is vooral belangrijk voor profielen, uploads en beheerdersacties.

## Privacy en beveiliging

Het Archief gebruikt authenticatie en toegangscontrole om gebruikers en hun gegevens te beschermen. Databasebeveiliging via Row Level Security (RLS) beperkt welke gegevens een gebruiker kan benaderen. Gevoelige acties worden waar nodig via server-side functies gecontroleerd.

Publieke frontendcode is niet de plek voor geheime serverreferenties. Beheerdersrechten en andere gevoelige backendacties horen niet uitsluitend afhankelijk te zijn van wat de browserinterface toont.

## Ontwikkeling

Het Archief is een doorlopend project. Functies, vormgeving en backendonderdelen worden iteratief uitgebreid en verbeterd. Daarbij ligt de nadruk op een stabiele gezamenlijke muziekervaring, realtime samenwerking, een herkenbare community en een interface die zowel op desktop als mobiel bruikbaar is.

Het doel is niet alleen een muziekspeler, maar een complete eigen omgeving waarin muziek, video en community samenkomen.

---

**Project:** Het Archief  
**Website:** https://sp1kkelpoes.github.io/Het_Archief_1.0/  
**Repository:** https://github.com/Sp1kkelpoes/Het_Archief_1.0/
