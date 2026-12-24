# Schizo Voetbal

Een 3D-voetbalspel op de Games-pagina: altijd elf tegen elf, met mensen, bots, GEM (Gemini) of alles door elkaar. Daaronder, bij Games, staan ook de Schizo-verslagen.

## Het spel

- **Wedstrijd:** normaal, alleen penalty's, of beide (gelijkspel wordt een penaltyserie). Tot acht mensen, vier per team; de rest vullen bots of GEM in. Meedoen kan met een code, een link (`?voetbal=CODE`) of een open kamer, ook halverwege.
- **Echte regels:** inworpen, corners, doeltrappen, buitenspel, vrije trappen, strafschoppen, geel, twee keer geel en rood. De scheidsrechter is instelbaar, tot en met "Hoort stemmen".
- **Sabotage:** maximaal twee kaarten per persoon (Q en E). Nieuwe kaarten zitten in kratten op het veld.
- **Wikipedia:** elke vier seconden spel is er 0,1% kans op de joker (Jaldabaoth, alles tegelijk) en 0,8% op een ander artikel met een eigen effect. De tekst komt live van Wikipedia, met bronvermelding; lukt dat niet, dan staat er een eigen zin.
- **Muziek:** Heartbeat, Heartbreak uit de eigen bibliotheek, voor iedereen op hetzelfde moment.

### Hoe het online werkt

Eén browser (de "runner", aangewezen door de database) rekent de wedstrijd uit en stuurt de stand rond. De anderen rekenen met dezelfde regels vooruit, dus je eigen speler reageert direct. Valt de runner weg, dan neemt een ander het na ongeveer vijf seconden over. Elke stoel heeft een eigen privékanaal waarop alleen die speler kan zenden.

De uitslag komt dus uit de browser van een speler. De database weigert onmogelijke uitslagen, maar kan niet alles narekenen. Daarom telt voetbal niet mee voor de ranglijsten van TEGENSLAG.

| Bestand | Wat |
|---|---|
| `js/games/voetbal-engine.js` | regels en natuurkunde, zonder scherm of netwerk |
| `js/games/voetbal-bots.js` | bots en GEM's ploeg |
| `js/games/voetbal-net.js` | online spelen |
| `js/games/voetbal-veld.js`, `poppetje.js` | 3D (Three.js 0.170, pas geladen als het nodig is) |
| `js/games/voetbal.js`, `css/voetbal.css` | podium, besturing, cut-ins |
| `supabase/voetbal.sql` | kamers, rechten, uitslagen; na `games-kamers.sql`, kan opnieuw |
| `supabase/functions/voetbal-gem/` | wat GEM zegt en doet |

**Getest (24 december 2026):** 73 controles op de spelregels en 65 op database en rechten. In de browser met een nagemaakte server: twee spelers in één wedstrijd (verschil hooguit een halve meter), uitslag, revanche, runner die wegvalt, penaltyserie, GEM en telefoonformaat. Niet getest: een echte telefoon en meer dan twee mensen tegelijk.

# Schizo-verslagen

Een bezoeker kiest een wedstrijd, een obsessie, een decennium en een lengte. Gemini schrijft er een verzonnen dossier bij. Alle dossiers blijven staan en zijn door alle leden te lezen.

De schrijfopdracht komt van een vriend van de site en staat in `supabase/functions/schizo-voetbal/write.js`. Toegevoegd zijn: antwoord in vaste onderdelen, geen echte personen, en geen complotten over echte groepen.

## Hoe het werkt

1. `js/schizo.js` stuurt de bestelling naar de functie `schizo-voetbal`.
2. De functie controleert de login en de invoer en vraagt `schizo__claim` of het mag.
3. Gemini schrijft. `dossier()` keurt het antwoord: ontbreekt er een onderdeel, dan wordt niets bewaard.
4. De functie bewaart het dossier in `schizo_dossiers`; de pagina toont het als gewone tekst.

**Eerlijkheid:** er is geen koppeling met een echt archief. Elk knipsel krijgt daarom altijd het label RECONSTRUCTIE / APOCRYF of ARCHIEF-HALLUCINATIE, ook als Gemini dat vergeet, en boven elk dossier staat dat niets echt gebeurd is.

**Limieten:** drie per vijf minuten en twintig per dag per persoon, honderd per dag samen. Wie gemute is, kan niet bestellen. Een dossier weggooien geeft geen nieuwe beurt.

**Rechten:** leden lezen alles. Alleen de besteller en admins kunnen een dossier verwijderen. Schrijven kan alleen de serverfunctie.

"In de chat zetten" vult het chatvak in; versturen doet de bezoeker zelf.

## Bestanden

`js/schizo.js`, `css/schizo.css`, `#schizo-files` in `index.html`, `assets/art/schizo.svg`, `assets/icons/voetbal.svg`, `supabase/schizo-voetbal.sql` (kan opnieuw worden uitgevoerd), `supabase/functions/schizo-voetbal/`.

## Getest (24 december 2026)

28 van 28 controles op rechten, limieten, invoer en antwoorden. In de browser met een nagemaakte Gemini: bestellen, limiet, verwijderen, chat, Engels en telefoonformaat.
