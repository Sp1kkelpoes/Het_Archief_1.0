# Voetbal

Een 3D-voetbalspel op de Games-pagina, elf tegen elf, met gewone voetbalregels. De grappen en sabotage zitten in TEGENSLAG, niet hier.

## Het spel

- **Eén speler:** je bent de hele wedstrijd dezelfde voetballer. In de lobby kies je je plek (1 tot en met 10). De keeper en alle andere spelers doen het zelf: vrijlopen, dekken, passen, schieten en keepen.
- **Wedstrijd:** normaal, alleen strafschoppen, of beide (gelijkspel wordt een strafschoppenserie). Twee helften, van kant wisselen in de rust.
- **Regels:** aftrap, inworpen, corners, doeltrappen, buitenspel (uit te zetten), vrije trappen, strafschoppen, voordeel, geel, twee keer geel en rood. De strengheid van de scheidsrechter is instelbaar.
- **Samen spelen:** tot acht mensen, vier per team. De rest zijn bots, of GEM (Gemini) als trainer. Meedoen kan met een code, een link (`?voetbal=CODE`) of een open kamer, ook halverwege.
- **Besturing:** lopen met WASD of de pijlen, Shift is rennen. Linkermuis schiet, rechtermuis passt of vraagt de bal, Q is een hoge bal (langer ingedrukt is harder of verder). F tackelt, Ctrl of C is een sliding. De muis bepaalt de richting; tijdens het laden laat een lijn met pijltjes zien waar de bal heen gaat. Op een telefoon: links op het scherm slepen, rechts de knoppen.
- **Dansjes:** Tab vasthouden, aanwijzen, loslaten. Lopen of schieten stopt het dansje. Floss is een bekende dansstap, de andere bewegingen zijn zelf bedacht of algemeen.
- **Instellingen:** tandwiel of O. Elke actie heeft twee eigen toetsen. Verder kwaliteit, schaduw, publiek, shader, camera, slappe spelers, softbody, gore (0 tot 10), namen en richten. Alles blijft in de eigen browser staan.
- **Ctrl + W** sluit in een gewoon venster het tabblad. Op volledig scherm vangt het spel die toets in Chrome en Edge op.
- **Camera:** V wisselt tussen over de schouder, eerste persoon en televisie. In de eerste twee kijk je rond met de muis; de browser houdt de muis dan vast, Escape laat los. Op een telefoon staat de televisiecamera aan.
- **Kleren:** iedereen draagt wat in de kleedkamer gekozen is (zie `KIST.md`).
- **Muziek:** elf nummers uit de eigen bibliotheek (`SONGS` in `voetbal.js`), voor iedereen op hetzelfde moment. Eigen knoppen voor uit en voor het volgende nummer; overslaan geldt alleen voor jezelf.

## 666

Typ 666 tijdens de wedstrijd en je krijgt een wapen; nog een keer 666 of G doet het weg. Alleen met een toetsenbord.

- B vasthouden opent het wapenwiel: kalasjnikov, shotgun, minigun, sniper, Desert Eagle, katana, granaten, bazooka en mes. Cijfers 1 tot en met 9, X en het muiswiel wisselen ook.
- Linkermuis vuurt, R herlaadt, een leeg magazijn herlaadt vanzelf. De middelste muisknop houdt een doel vast en springt door als dat is uitgeschakeld.
- De rechtermuisknop richt over de korrel, de sniper heeft een scope. Dan is de spreiding 28% van normaal en loop je op 60% snelheid; dat zit in de spelregels, dus iedereen rekent ermee.
- In de eigen camera's telt hoogte mee: hoofd, romp en benen zijn aparte treffers.
- Iedereen heeft 100 levens. Wie op nul staat ligt er als bot 10 seconden uit en als mens 4,5 seconde, en staat daarna heel weer op. Een aftrap maakt iedereen weer heel.
- Wapens werken voor iedereen in de wedstrijd. Schade en verloren ledematen rekent de runner uit; bloed, darmen en resten maakt elke browser zelf. Zonder wapens blijft het voetbal bloedeloos.
- Bloed op het gras is een laag op de grafische kaart: het vloeit uit, blijft in het gras hangen, droogt op en wordt meegesleept door lichamen, schoenen en de bal. Het kost niets tot de eerste druppel.
- Bij `prefers-reduced-motion` zijn er geen slappe lichamen, geen darmen, weinig druppels en geen bloed op het scherm.

## Hoe het online werkt

Eén browser (de "runner", aangewezen door de database) rekent de wedstrijd uit en stuurt de stand rond. De anderen rekenen met dezelfde regels vooruit, dus je eigen speler reageert direct. Valt de runner weg, dan neemt een ander het na ongeveer vijf seconden over. Elke stoel heeft een eigen privékanaal waarop alleen die speler kan zenden.

De uitslag komt dus uit de browser van een speler. De database weigert onmogelijke uitslagen, maar kan niet alles narekenen. Daarom telt voetbal niet mee voor de ranglijsten en is er een grens aan de credits per dag.

| Bestand | Wat |
|---|---|
| `js/games/voetbal-engine.js` | regels en natuurkunde, zonder scherm of netwerk |
| `js/games/voetbal-bots.js` | medespelers, tegenstanders en keepers |
| `js/games/voetbal-net.js` | online spelen |
| `js/games/voetbal-veld.js` | stadion, camera's en wat je ziet gebeuren (Three.js 0.170, pas geladen als het nodig is) |
| `js/games/lijf.js`, `mens.bin` | de mensen: spieren, slap vallen, zachte delen, kleren, haar, vuil en wonden |
| `js/games/wapens.js` | de wapens en messen in 3D, ook voor het wiel |
| `js/games/voetbal-gras.js` | grassprieten rond de camera |
| `js/games/speler.js` | Three.js laden en kleine modellen |
| `tools/mens/` | maakt `mens.bin` uit het basismodel van MakeHuman |
| `js/games/voetbal-bloed.js` | vloeibaar bloed, druppels en darmen |
| `js/games/voetbal-shader.js` | de shaders over het beeld |
| `js/games/voetbal-instel.js` | toetsen, grafische keuzes, namen van wapens en dansjes |
| `js/games/voetbal.js`, `css/voetbal.css` | schermen en besturing |
| `supabase/voetbal.sql` | kamers, rechten, uitslagen; na `games-kamers.sql`, kan opnieuw |
| `supabase/functions/voetbal-gem/` | wat GEM als trainer zegt en kiest |

## Het mensmodel

De lichamen komen van het basismodel van [MakeHuman](https://github.com/makehumancommunity/makehuman), vrijgegeven onder CC0. Verhoudingen, gezichten, kleren, haar en beweging zijn van onszelf. Iedereen draagt altijd kleren.

## Getest (25 december 2026)

116 controles op de spelregels, 543 op wapens, dansjes, hoogte en momentopnamen, 401 op richten, en 74 op database en rechten.

In de browser met een nagemaakte server: de drie camera's, alle wapens in de hand, richten en de scope, raken en uitschakelen, wapenwiel, schieten op doel, strafschoppen, telefoonformaat, de kleedkamer, en twee mensen in één wedstrijd die elkaar neerschieten (levens, kogels en ledematen gelijk aan beide kanten).

Niet getest: een echte telefoon, meer dan twee mensen tegelijk, antwoorden van de echte Gemini, en het vasthouden van de muis in een gewoon browservenster (het testvenster weigert dat; daar werkt de reserve zonder vasthouden).
