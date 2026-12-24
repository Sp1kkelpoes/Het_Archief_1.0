# Voetbal

Een 3D-voetbalspel op de Games-pagina, elf tegen elf, met gewone voetbalregels. De grappen en sabotage zitten in TEGENSLAG, niet hier.

## Het spel

- **Eén speler:** je bent de hele wedstrijd dezelfde voetballer. In de lobby kies je je plek (1 tot en met 10). De keeper en alle andere spelers doen het zelf: vrijlopen, dekken, passen, schieten en keepen.
- **Wedstrijd:** normaal, alleen strafschoppen, of beide (gelijkspel wordt een strafschoppenserie). Twee helften, van kant wisselen in de rust.
- **Regels:** aftrap, inworpen, corners, doeltrappen, buitenspel (uit te zetten), vrije trappen, strafschoppen, voordeel, geel, twee keer geel en rood. De strengheid van de scheidsrechter is instelbaar.
- **Samen spelen:** tot acht mensen, vier per team. De rest zijn bots, of GEM (Gemini) als trainer. Meedoen kan met een code, een link (`?voetbal=CODE`) of een open kamer, ook halverwege.
- **Besturing:** lopen met WASD of de pijlen. Met bal: Spatie passen, E schieten, Q hoge bal (langer ingedrukt is harder of verder). Zonder bal: Spatie vraagt om de bal, E pakt hem af, Q is een sliding. Shift is sprinten. Op een telefoon: links op het scherm slepen, rechts de knoppen.
- **Kleren:** iedereen draagt wat in de kleedkamer gekozen is (zie `KIST.md`).
- **Muziek:** Heartbeat, Heartbreak uit de eigen bibliotheek, met een eigen knop om hem uit te zetten.

## Hoe het online werkt

Eén browser (de "runner", aangewezen door de database) rekent de wedstrijd uit en stuurt de stand rond. De anderen rekenen met dezelfde regels vooruit, dus je eigen speler reageert direct. Valt de runner weg, dan neemt een ander het na ongeveer vijf seconden over. Elke stoel heeft een eigen privékanaal waarop alleen die speler kan zenden.

De uitslag komt dus uit de browser van een speler. De database weigert onmogelijke uitslagen, maar kan niet alles narekenen. Daarom telt voetbal niet mee voor de ranglijsten en is er een grens aan de credits per dag.

| Bestand | Wat |
|---|---|
| `js/games/voetbal-engine.js` | regels en natuurkunde, zonder scherm of netwerk |
| `js/games/voetbal-bots.js` | medespelers, tegenstanders en keepers |
| `js/games/voetbal-net.js` | online spelen |
| `js/games/voetbal-veld.js`, `speler.js` | stadion en voetballers in 3D (Three.js 0.170, pas geladen als het nodig is) |
| `js/games/voetbal.js`, `css/voetbal.css` | schermen en besturing |
| `supabase/voetbal.sql` | kamers, rechten, uitslagen; na `games-kamers.sql`, kan opnieuw |
| `supabase/functions/voetbal-gem/` | wat GEM als trainer zegt en kiest |

## Getest (25 december 2026)

116 controles op de spelregels en 74 op database en rechten. Daarnaast nagespeelde wedstrijden tussen bots: gemiddeld tien schoten en bijna twee doelpunten.

In de browser met een nagemaakte server: hele wedstrijd met uitslag en credits, doelpunt met herhaling, rust, inworp, doeltrap, strafschoppenserie, twee mensen in één wedstrijd (de bal wijkt in het midden 14 cm af), een runner die wegvalt, spelen tegen GEM en telefoonformaat.

Niet getest: een echte telefoon, meer dan twee mensen tegelijk en antwoorden van de echte Gemini.
