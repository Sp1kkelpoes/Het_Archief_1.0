# Schizo-verslagen

Verzonnen wedstrijdverslagen op de Games-pagina. Het voetbalspel zelf staat in `VOETBAL.md`.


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
