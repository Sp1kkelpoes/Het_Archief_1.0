# Rewards: credits, boxen, kleedkamer en battles

Credits zijn speelgeld. Je kunt ze niet kopen en niet uitbetalen. Er is geen koppeling met echt geld.

## Verdienen

| Waarmee | Hoeveel | Grens per dag |
|---|---|---|
| Eerste bezoek | 500 | één keer |
| Dagelijkse beloning | willekeurig, plus een extraatje voor je reeks | één keer |
| TEGENSLAG | winst 25, tegen mensen 50; verlies levert ook iets op | 500 |
| Eindeloos | naar je score | 400 |
| Voetbal | winst 50, minder bij gelijk of verlies | 300 |
| Een level omhoog | 20 plus 2 per level; elk vijfde level ook een voorwerp. Staan er veel klaar, dan haal je ze per vijf op | geen |
| Een voorwerp verkopen | de volle waarde | geen |

Een admin kan in het Admin Panel credits geven of weghalen. Spelen met credits, rain en elkaar tippen: zie [HOUSE.md](HOUSE.md).

## Boxen

De prijs, de kansen en de inhoud staan in de tabel `kist_boxes`. Wie de kansen wil veranderen, past `odds` aan in `kist.sql` en voert dat opnieuw uit: zes getallen, van gewoon naar zeldzaam, samen 100.000. De pagina rekent de getoonde kans per voorwerp zelf uit, dus die klopt altijd.

Sommige boxen hebben een vaste lijst met een eigen kans per voorwerp, tot 0,01%. Er zijn acht zeldzaamheden: Goddelijk begint bij 10.000 credits en Onmogelijk loopt van 1 tot 10 miljoen. Voorwerpen met `pool: false` zitten alleen in boxen die ze bij naam noemen; zo blijven oude openingen na te rekenen.

De database trekt het voorwerp, en pas daarna gaat de roulette draaien. De browser kan de uitkomst dus niet beïnvloeden. Elke opening heeft een eigen sleutel: dezelfde aanvraag twee keer sturen kost maar één keer.

Onder "Geopend" staan je laatste veertig openingen.

## Levels

Alles wat je inzet telt mee. Je level is de wortel van je totale inzet gedeeld door 100. Kom je weer uit een battle voordat hij begint, dan gaat die inzet er ook weer af.

## Houden, verkopen en de shop

Wat uit een box komt is van jou, ook dubbel. Je verkoopt het voor de volle waarde, of je houdt het. Na een gewonnen battle kun je in plaats van credits ook spullen uit de pot nemen; hun waarde gaat van je winst af. In de shop liggen elke dag tien andere voorwerpen voor 5% boven hun waarde. De rest kost 30% extra.

## Eigen boxen

Iedereen kan twaalf eigen boxen maken met 2 tot 24 bestaande voorwerpen en zelfgekozen kansen (samen 100%). De database rekent de prijs uit: de gemiddelde inhoud gedeeld door 0,95. Een box weghalen verbergt hem alleen, zodat oude battles blijven kloppen.

## Controleren

Elke speler heeft een geheime serversleutel, een eigen sleutel en een teller. Je ziet vooraf de SHA-256 van de serversleutel. Een trekking is `HMAC-SHA256(serversleutel, "eigen sleutel:teller:blok")`; elke vier bytes zijn een getal tussen 0 en 1. Vervang je de sleutel, dan wordt de oude zichtbaar en kun je alles narekenen. Een battle heeft een eigen sleutel die na afloop zichtbaar wordt; de knop "Controleren" rekent hem in je browser na.

## Kleedkamer

- **Voetbal:** shirt, schoenen, kapsel en armen.
- **TEGENSLAG:** plaat, bal, spoor en een mascotte die op je plaat zit.

Een ander ziet wat je draagt. In TEGENSLAG verandert de maat van plaat en bal nooit.

### Dansen, kietelen en slopen

- **Laat hem dansen** speelt een nummer uit de bibliotheek (standaard Jealousy) en danst op de maat. Zolang hij danst zijn alle andere geluiden van de site stil, alleen bij jou (`ArchiveSound.solo`).
- De maat van bekende nummers staat in `js/kist/maten.js`; bij een nieuw nummer wordt hij ter plekke gezocht (`js/kist/maat.js`).
- **Kietelen**: aai met de veer. Lang genoeg en hij ligt dubbel op de grond. **Zielig mesje**: ingedrukt houden en zagen, per lichaamsdeel. Na een paar seconden rust groeit hij weer aan.
- **Hooligans**: elke seconde 1,2% kans, hooguit een keer per 40 seconden, niet terwijl je hem kietelt of snijdt.
- Gore op 0 in de voetbalinstellingen zet mesje, gore-dansen en hooligans uit. Bij "minder beweging" danst hij alleen de rustige stap en komen er geen hooligans.

## Battles

Iedereen opent dezelfde boxen, hooguit 48. De hoogste waarde wint de pot. In 2 vs 2 delen de twee winnaars hem: ieder de helft. Mogelijk zijn 1 vs 1, 1 vs 1 vs 1, 1 vs 1 vs 1 vs 1 en 2 vs 2, met mensen of bots.

| Regel | Wat |
|---|---|
| Crazy | de laagste wint |
| Terminal | alleen de laatste box telt |
| Groep | alles wordt eerlijk gedeeld |
| Muntje | kop of munt tussen de beste twee |
| Jackpot | een rad beslist; jouw deel van de waarde is jouw kans |
| Crazy + Jackpot | hetzelfde rad, maar de laagste heeft de grootste kans |
| Reaper | in de laatste rondes valt telkens de slechtste af |

De database rekent de hele battle in één keer uit zodra hij vol is. Daarna spelen alle browsers dezelfde film af. Besloten battles staan nergens in een lijst; meedoen kan met de code of een link (`?battle=CODE`). Wie een lobby verlaat, krijgt zijn inleg terug.

**Lenen:** je kunt tot 90% van je inleg lenen. Met 90% kost een battle van 90 credits er 9, en van een winst van 900 krijg je 90. Afgelopen battles kun je nog twee uur terugkijken.

## Bestanden

| Bestand | Wat |
|---|---|
| `js/games/cosmetica.js` | alle voorwerpen, zeldzaamheden en boxen |
| `js/kist/kist.js`, `css/kist.css` | de pagina |
| `js/kist/show.js` | openen en battles in beeld |
| `js/kist/plaatjes.js` | tekent de voorwerpen |
| `js/kist/pop.js` | je personage: draaien, kietelen, snijden, hooligans |
| `js/kist/dans.js`, `maat.js`, `maten.js` | dansen, de maat zoeken en de bekende maten |
| `js/games/outfits.js` | wat anderen dragen |
| `supabase/kist.sql` | tabellen, trekking, uitbetaling en rechten; na `voetbal.sql`, kan opnieuw |

Een nieuw voorwerp hoort in `MORE` (`pool: false`) en moet in `cosmetica.js` én in de lijst bovenaan `kist.sql` staan, met hetzelfde id en dezelfde zeldzaamheid.

## Rechten

Browsers kunnen de tabellen niet lezen of beschrijven, behalve wat iemand draagt. Alles gaat via functies die zelf controleren wie het vraagt. Elke verandering van een saldo staat in `kist_ledger`.

## Getest (25 december 2026)

616 controles op trekking, kansen, uitbetaling, lenen, delen, verkopen, eigen boxen, rechten en dubbele aanvragen. In de browser met een nagemaakte server: openen (1 en 5 tegelijk), een gouden vondst, te weinig credits, geschiedenis, kleden, dagelijkse beloning, credits geven als admin, alle battleregels, een battle tussen twee vensters, een battle van 42 boxen met lening, een eigen box maken, kopen, verkopen en een level ophalen.

Niet getest: een echte telefoon en battles met vier echte mensen.
