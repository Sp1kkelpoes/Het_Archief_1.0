# TEGENSLAG en de Games-pagina

Een pingpongspel met drukplaten en een prop papier. Eigen spelregel: na een paar keer terugslaan is je **tegenslag** geladen, een slag die 1,4 keer zo snel is en gespiegeld wegkaatst.

## Standen

| Stand | Hoe het werkt |
|---|---|
| Eigen spel | Een kamer voor 1 tegen 1 of 2 tegen 2. Elke plek is een mens, een bot (vier niveaus) of GEM. Wat bij de start leeg is, wordt een bot. |
| Snel duel | Wachtrij, automatisch gekoppeld, standaardregels. |
| Tegen GEM | Een eigen kamer met GEM (Gemini) al aan de overkant. 1 tegen 1 of 2 tegen 2; bij 2 tegen 2 neemt GEM een tweede GEM mee. |
| Eindeloos | Alleen tegen de drukpers. Elke twee punten een nieuwe editie. Drie levens. |

De maker van een kamer kiest: spelers, punten (3 tot 15), tempo, versnelling per slag, grootte van de plaat, na hoeveel slagen de tegenslag klaar is, samen om de beurt of elk een helft, mist en krimpende platen. Drie knoppen zetten alles in één keer goed: Standaard, Rustig aan en Chaos. De laatste keuze wordt onthouden.

Een kamer heeft een code van zes tekens en een link (`?kamer=CODE`). Hij staat alleen in de lijst als de maker "Iedereen mag binnenlopen" aanzet. Wie de code heeft, mag ook de plek van een bot innemen.

Alleen 1 tegen 1 tussen twee mensen met de standaardregels telt mee voor de ranglijst.

Besturing: W/S, pijltjes, muis of vinger. Spatie, klikken of de knop zet de tegenslag klaar. Esc is pauze als je alleen speelt, en anders weggaan.

## Herrie en afleiding

- **Omroeper:** first blood, double kill tot en met godlike, denied, humiliation, match point en een stapel pesterige opmerkingen. `hype.js` telt de reeksen en kiest de zin.
- **Cut-in:** bij punten en tegenslagen scheurt er een strook door het beeld met de profielfoto van de speler.
- **Gerrit de duif:** stelt midden in een rally een vraag met twee gewone antwoorden en één deadpan. Kiezen met 1, 2 of 3, klikken of tikken; de bal wacht niet. Alle spelers krijgen dezelfde vraag op hetzelfde moment, omdat iedere browser die uit de stand van het spel afleidt. Het antwoord gaat via `party:<id>:live` naar de anderen en telt nergens voor mee. Nieuwe vragen: een regel erbij in `TALKS` in `talk.js`, in het Nederlands en Engels.
- **Crits:** pixelkruisjes en een crit-geluid bij een tegenslag of harde klap.
- **Muziek:** "Beneath the Mask" uit de bibliotheek van de site. De plek in het nummer volgt uit de serverklok, dus iedereen hoort hetzelfde moment. Zolang het spel open is, staan radio en eigen speler op stil; ze lopen wel door. Staat het nummer niet meer in de bibliotheek, dan is er geen spelmuziek.

Geluid en muziek hebben elk een knop in het spel en staan standaard aan. Dat staat los van de interfacegeluiden. De geluidsknop rechtsboven op de site gaat overal overheen: radio, eigen speler, Watchroom, spel en interfacegeluiden. Zet je in het spel iets aan, dan gaat die demping eraf.

Alle geluiden zitten in één bestand, `assets/sounds/tegenslag.mp3`; de tabel boven in `noise.js` zegt waar elk stuk begint. De stem komt uit de spraaksynthese eSpeak NG en is daarna bewerkt. Toeter, trombone, klap, kras en duif zijn berekend. De crit en de houweel zijn aangeleverde Minecraft-geluiden (Mojang).

## Sabotage

- **Kaarten:** iedereen krijgt per potje drie van de vijf kaarten: Trip, Omgekeerd (besturing gespiegeld), Inktvlek, Duivenplaag en Aardbeving. Spelen met Q, E, R of een tik. Een kaart raakt het hele andere team, zes seconden lang. Zolang dat team nog last heeft, kan er geen kaart bij. Bots spelen hun kaarten ook en mikken slechter als ze zelf gesaboteerd zijn.
- **Rammen:** na een punt kan er een ramronde komen: vier seconden zo vaak mogelijk op spatie. Het winnende team krijgt een volle meter, het andere gaat trippen. Kans 35% per punt, nooit na het eerste punt, en minstens vier punten ertussen.
- **Tegenslag:** zolang een tegenslag onderweg is, tript het veld even mee.
- **Wie beslist:** de database deelt, controleert en telt (`party_card`, `party_mash`). De browser tekent alleen. Aantallen worden begrensd op 60; een browser die zelf telt kan dus hooguit een snelle duim nadoen.
- **Eindeloos:** om de drie edities daagt de Drukpers je uit. De spelstappen staan dan stil, dus de server kan de ronde nog steeds precies nabootsen. Verlies je, dan zijn de effecten alleen beeld en besturing.
- **Uitzetten:** "Sabotage" bij Extra in de kamer zet kaarten en rammen uit; het potje telt dan niet mee voor de ranglijst. Wie in het systeem minder beweging heeft gekozen, ziet stilstaande, zachtere kleuren.

## GEM

GEM is bot nummer 5. **Gemini bedenkt, de database speelt.** Gemini antwoordt te traag om een prop terug te slaan, dus dat doet `party__fly`, net als bij de andere bots.

- **Tussen de punten** krijgt Gemini de stand, wie waar miste, GEM's kaarten en het laatste antwoord van de speler. Het geeft terug: waar GEM heen slaat (boven, midden, onder), hoeveel risico, welke kaart, wel of geen tegenslag, een opmerking, en een gesprekje met drie antwoorden.
- **Praten:** de opmerking komt rechtsboven in beeld. Het gesprekje vervangt een vraag van Gerrit. Alles in het Nederlands en Engels, en voor alle spelers gelijk.
- **Eén GEM per kamer:** nooit aan beide kanten. De andere kant wordt dan een meester-bot.
- **Zonder Gemini** (storing of limiet) speelt GEM gewoon door zonder plan en stelt Gerrit de vragen.
- **Limieten**, zodat de chat genoeg overhoudt: per kamer hoogstens eens per 8 seconden, samen 10 keer per minuut en 400 per dag, per persoon 150 per dag. Ze staan in `party__gem_ask`.
- **Privacy:** er gaan geen namen of getypte teksten naar Gemini. Het plan zelf wordt nooit naar browsers gestuurd.

## Iedereen dezelfde versie

Voor elk potje vergelijkt de pagina haar eigen versie (`?v=` achter `games.js`) met die in de nieuwste `index.html`. Loopt ze achter, dan ververst ze zichzelf en onthoudt ze de kamercode. **Verhoog dus bij elke wijziging aan het spel het versienummer overal.** Aanleiding: op 24 december had maar een van de twee spelers in een duel geluid en vragen, waarschijnlijk doordat de ander een oude pagina open had staan.

## Bestanden

| Bestand | Taak |
|---|---|
| `js/games/tegenslag-engine.js` | De regels. Geen DOM, klok of `Math.random`: hetzelfde begingetal en dezelfde invoer geven altijd dezelfde score. |
| `js/games/arena.js` | Tekenen op canvas en besturing. |
| `js/games/party.js` | Verbinding met een kamer: voorspellen, bijsturen, klok gelijkzetten. |
| `js/games/room.js` | Het kamerscherm: plekken, bots en regels. Ook de namen en gezichten van spelers. |
| `js/games/tegenslag.js` | Speelscherm: aftellen, pauze, wachtrij, intro, uitslag. |
| `js/games/hype.js` | Welke kreet wanneer. Alleen tellen en kiezen. |
| `js/games/sabotage.js` | Kaarten, wie waar last van heeft, en het rammen. |
| `js/games/gem.js` | GEM: wanneer de server gevraagd wordt, en de opmerkingen in beeld. |
| `js/games/talk.js` | Gerrit: vragen, antwoorden en het tekstvak. |
| `js/games/noise.js` | Omroeper, effecten en spelmuziek. |
| `js/games/games.js` | De pagina: ranglijsten, uitslagen, uitnodigingen, spelcijfers op profielen. |
| `css/games.css` | Vormgeving van pagina en speelscherm. |
| `supabase/games-tegenslag.sql` | Basis: records, ranglijst, wachtrij, codes. Kan veilig opnieuw worden uitgevoerd. |
| `supabase/games-kamers.sql` | Kamers, bots en regels. Uitvoeren ná het vorige bestand; kan ook opnieuw. |
| `supabase/functions/gem-game/` | Vraagt Gemini om tactiek en tekst. `think.js` bevat de opdracht. |
| `supabase/functions/game-score/` | Speelt een eindeloze ronde na en bewaart de score. |

`supabase/functions/game-score/engine.js` **moet een exacte kopie zijn** van `js/games/tegenslag-engine.js`. Verander je de regels, kopieer het bestand dan en publiceer de functie opnieuw, anders worden scores afgekeurd.

Een nieuw spel erbij: een kaart in `#games-view`, een eigen bestand in `js/games/` en een eigen waarde in de kolom `game` van `game_records`.

## Synchronisatie

Er is geen spelserver; de database is de scheidsrechter.

1. Tussen twee platen vliegt de prop in een rechte lijn. De server bewaart alleen zo'n traject: beginpunt, snelheid, begintijd en welke plek hem moet terugslaan. Alle browsers rekenen daaruit dezelfde baan uit.
2. Is het jouw beurt, dan meldt je browser de hoogte van je plaat. De server berekent zelf waar de prop is en beslist raak of mis.
3. Bots speelt de server zelf, op het moment dat het traject ontstaat. Hun antwoorden gaan als extra trajecten mee, tot er weer een mens aan de beurt is of een bot mist. Zo ziet iedereen hetzelfde.
4. De nieuwe stand gaat via een privékanaal van Supabase Realtime (`party:<id>`) naar alle spelers.
5. De bewegingen van de platen gaan via `party:<id>:live`, hoogstens acht keer per seconde. Die zijn alleen voor het beeld en tellen niet mee.
6. De browser voorspelt de slag alvast en schuift bij als de server iets anders zegt. Klokken worden gelijkgezet met het snelste antwoord van de server.

Dat is één keer schrijven per slag van een mens, nooit per beeld. Valt Realtime weg, dan haalt de browser de stand elke 0,7 seconde op.

**Weggaan of wegvallen:** bij 1 tegen 1 tussen twee mensen wint de ander. In alle andere gevallen neemt een bot de plek over. Wie wegvalt, wordt na 15 seconden stilte vervangen; binnen die tijd kun je na herladen gewoon verder. Verlaten kamers worden na drie minuten opgeruimd.

## Beveiliging

- Row Level Security op alle tabellen. Browsers mogen nergens schrijven, alleen vastgelegde functies aanroepen.
- Een kamer is alleen te volgen door wie erin zit. Spelers kunnen geen valse stand versturen. De code gaat nooit mee in uitzendingen.
- Alleen de maker verandert regels, start of zet iemand eruit. Daarna geldt een nieuwe code.
- De server keurt onmogelijke bewegingen, te vroege en te late meldingen af. Dubbele meldingen doen niets.
- Eén plek in de wachtrij per account. Codes raden stopt na tien pogingen per minuut.
- Bij de eindeloze stand stuurt de browser geen score maar wat de speler deed. De server speelt dat na met een begingetal dat hij zelf uitgaf.
- De servicesleutel staat alleen in de omgeving van de edge function.

## Testverslag (24 december 2026)

**Lokale testopstelling**, met de echte migraties in een lokale Postgres, nagemaakte Realtime en 45 tot 72 ms kunstmatige vertraging:

- 178 van 178 databasetests geslaagd (102 voor kamers, 76 voor de basis).
- Vier sessies naast elkaar, 2 tegen 2, elk een helft: rally van bijna 70 slagen, volledig potje, revanche, iemand die weggaat (bot neemt over), iemand die herlaadt en terugkomt.
- Twee mensen samen tegen twee bots, om de beurt: volledig potje.
- Alleen tegen bots, met alle extra's aan, pauze en verder.
- Snel duel zonder Realtime: volledig potje tot 7-1, met zichtbare correcties van de prop.
- Verschil in de plaats van de prop tussen de schermen, op een veld van 1000 breed: met twee mensen doorgaans 4, met vier doorgaans 15 en in 95% van de tijd hoogstens 52.
- Botsterkte (slagen per misser, normale plaat): makkelijk ruim 2, normaal 5, moeilijk 13, meester 30.
- Eindeloos, Engels, breedtes 390, 640, 1280 en 1440.

Geluid, cut-ins en Gerrit, op dezelfde opstelling:

- Twee spelers met twee bots en een snel duel, beide tot en met de uitslag: dezelfde vraag op beide schermen, 4 ms na elkaar; antwoorden komen bij de ander aan; muziek 0,02 seconde uit elkaar.
- Een antwoord aanklikken zet geen tegenslag klaar. De sitemuziek is stil in het spel en weer hoorbaar erna.
- 69 van 69 controles op reeksen, geluidstabel en vragenlijst.
- Sabotage: 52 van 52 databasecontroles (delen, valsspelen, rammen, bots, pauze) en opnieuw 102 van 102 op de kamers. Een heel duel tot 7: beide spelers kregen even vaak een vraag, een ramronde en een kaart. Een eindeloze ronde met rammen erin is door de server goedgekeurd.
- De effecten kosten ongeveer 2 ms per beeld op de testcomputer.
- GEM: 60 van 60 databasecontroles (rechten, limieten, vreemde antwoorden, mikken). GEM slaat in 82 tot 93% van de gevallen naar de gekozen plek. In de browser, met een nagemaakte Gemini: 1 tegen 1 tot de uitslag, twee mensen tegen GEM en GEM II met dezelfde vragen op beide schermen, Gemini die halverwege uitvalt, en telefoonformaat.
- De klank zelf is alleen gemeten, niet door een mens beoordeeld.

**Echte database**, in een transactie die daarna is teruggedraaid: kamer maken, meedoen met een code, van plek wisselen, starten met bots, weggaan en pauze werken. Een gast die wil starten, direct lezen, interne functies en een vreemde worden geweigerd.

**Niet getest:** een potje tussen echte ingelogde accounts via de echte Realtime-verbinding, en spelen op een echte telefoon.

## Bekende grenzen

- Een programma dat perfect mikt binnen de regels is niet te herkennen.
- Het spel zelf is niet te spelen met een schermlezer; de menu's werken wel met het toetsenbord.
- In een kleine community kan de wachtrij leeg zijn. Eigen spel met bots werkt altijd.
- Bij veel vertraging (meer dan ongeveer een halve seconde) kan een slag zichtbaar worden teruggedraaid.
- Sluit iemand het tabblad, dan merken de anderen dat pas na 8 tot 15 seconden.

## Kleren

Plaat, bal, spoor en mascotte komen uit de kleedkamer (`KIST.md`). Ze veranderen alleen hoe het eruitziet, nooit de maat of de snelheid.
