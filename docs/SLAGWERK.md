# Slagwerk

Ritmespel op de Games-pagina. Je speelt mee met elk nummer uit de bibliotheek; de noten worden uit het geluid zelf gehaald, dus een nieuw nummer werkt vanzelf.

## Spelen

- Vier banen: `Q` `W` `O` `P`. Meester heeft er vijf: `Q` `W` `E` `O` `P`. `Spatie` is Extra Editie. Alles is te veranderen. Op een telefoon tik je op de banen.
- Binnen 40 ms is perfect (36 punten), daarbuiten goed (30). Een staart levert punten zolang je vasthoudt, een blauwe pijl is op tijd loslaten.
- Na 10, 20 en 30 op rij telt alles 2, 3 en 4 keer. Een heel gouden stuk raken geeft een balk Extra Editie: dubbele punten.
- Nul tot vijf sterren, plus goud. Speel je slecht, dan loopt de zaal leeg. Bij een lege zaal komt de knokploeg (niet bij rustige beelden, bloed uit, of een nummer uit `STIL` in `js/kist/maten.js`).
- Klinkt het niet gelijk (bluetooth): *Toetsen en vertraging* > *Meet mijn vertraging*.

## Bestanden

| Bestand | Wat |
| --- | --- |
| `js/slag/baan.js` | Luistert (maat, slagen, toonhoogte) en maakt per niveau de noten en het cijfer (1 tot 10) |
| `js/slag/werker.js` | Doet dat buiten beeld, in een worker |
| `js/slag/regels.js` | Raken, reeks, punten, zaal, sterren |
| `js/slag/podium.js` | Tekent de baan en de zaal |
| `js/slag/slag.js` | Schermen, geluid, toetsen, uitslag, ranglijst |
| `js/slag/cijfers.js` | De cijfers voor de lijst. Een nummer dat er niet in staat krijgt er een zodra iemand het kiest |
| `css/slag.css` | Vormgeving |
| `supabase/slagwerk.sql` | Ranglijst per nummer en niveau, en de meeste sterren |

## Ranglijst

De tabellen zijn dicht; alleen `slag_start`, `slag_finish`, `slag_board` en `slag_home` zijn er voor leden. Het spel wordt in de browser beoordeeld, dus de database kan een score niet bewijzen. Ze weigert alleen wat niet kan: te snel klaar, meer punten dan de noten waard zijn, een ronde twee keer inleveren. Daarom levert Slagwerk geen credits op.
