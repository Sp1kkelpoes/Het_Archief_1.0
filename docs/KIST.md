# Rewards: credits, boxen, kleedkamer en battles

Credits zijn speelgeld. Je kunt ze niet kopen, niet uitbetalen en niet aan een ander geven. Er is geen koppeling met echt geld.

## Verdienen

| Waarmee | Hoeveel | Grens per dag |
|---|---|---|
| Eerste bezoek | 500 | één keer |
| Dagelijkse beloning | willekeurig, plus een extraatje voor je reeks | één keer |
| TEGENSLAG | winst 25, tegen mensen 50; verlies levert ook iets op | 500 |
| Eindeloos | naar je score | 400 |
| Voetbal | winst 50, minder bij gelijk of verlies | 300 |
| Dubbel uit een box | de helft van de waarde | geen |

Een admin kan in het Admin Panel credits geven of weghalen.

## Boxen

De prijs, de kansen en de inhoud staan in de tabel `kist_boxes`. Wie de kansen wil veranderen, past `odds` aan in `kist.sql` en voert dat opnieuw uit: zes getallen, van gewoon naar zeldzaam, samen 100.000. De pagina rekent de getoonde kans per voorwerp zelf uit, dus die klopt altijd.

De database trekt het voorwerp, en pas daarna gaat de roulette draaien. De browser kan de uitkomst dus niet beïnvloeden. Elke opening heeft een eigen sleutel: dezelfde aanvraag twee keer sturen kost maar één keer.

Onder "Geopend" staan je laatste veertig openingen.

## Kleedkamer

- **Voetbal:** shirt, schoenen, kapsel en armen.
- **TEGENSLAG:** plaat, bal, spoor en een mascotte die op je plaat zit.

Een ander ziet wat je draagt. In TEGENSLAG verandert de maat van plaat en bal nooit.

## Battles

Iedereen betaalt hetzelfde en opent dezelfde boxen. De hoogste waarde wint de pot, in credits. Mogelijk zijn 1 vs 1, 1 vs 1 vs 1, 1 vs 1 vs 1 vs 1 en 2 vs 2, met mensen of bots.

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

Geld lenen en andermans inleg betalen zitten er bewust niet in.

## Bestanden

| Bestand | Wat |
|---|---|
| `js/games/cosmetica.js` | alle voorwerpen, zeldzaamheden en boxen |
| `js/kist/kist.js`, `css/kist.css` | de pagina |
| `js/kist/show.js` | openen en battles in beeld |
| `js/kist/plaatjes.js` | tekent de voorwerpen en de paspop |
| `js/games/outfits.js` | wat anderen dragen |
| `supabase/kist.sql` | tabellen, trekking, uitbetaling en rechten; na `voetbal.sql`, kan opnieuw |

Een nieuw voorwerp moet in `cosmetica.js` én in de lijst bovenaan `kist.sql` staan, met hetzelfde id en dezelfde zeldzaamheid.

## Rechten

Browsers kunnen de tabellen niet lezen of beschrijven, behalve wat iemand draagt. Alles gaat via functies die zelf controleren wie het vraagt. Elke verandering van een saldo staat in `kist_ledger`.

## Getest (25 december 2026)

471 controles op trekking, kansen, uitbetaling, rechten en dubbele aanvragen. In de browser met een nagemaakte server: openen (1 en 5 tegelijk), een gouden vondst, te weinig credits, geschiedenis, kleden, dagelijkse beloning, credits geven als admin, alle battleregels en een battle tussen twee vensters.

Niet getest: een echte telefoon en battles met vier echte mensen.
