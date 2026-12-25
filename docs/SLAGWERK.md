# Slagwerk

Ritmespel op de Games-pagina. Je speelt mee met elk nummer uit de bibliotheek; de noten worden uit het geluid zelf gehaald, dus een nieuw nummer werkt vanzelf.

## Spelen

- Vier banen: `Q` `W` `O` `P`. Meester heeft er vijf: `Q` `W` `E` `O` `P`. Alles is te veranderen. Op een telefoon tik je op de banen.
- Binnen 40 ms is perfect (36 punten), daarbuiten goed (30). Een staart levert punten zolang je vasthoudt, een blauwe pijl is op tijd loslaten.
- Na 10, 20 en 30 op rij telt alles 2, 3 en 4 keer. Een heel gouden stuk raken geeft vanzelf acht tellen dubbele punten.
- **Delen:** speel alles, zang, drums, bas of lead. Mis je een noot, dan valt dat geluid weg tot je weer raakt. De browser ontleedt het nummer zelf (`delen.js`), zonder AI-model; de delen zijn dus duidelijk te horen maar niet zo schoon als losse studiosporen.
- **Tempo:** 0,5 tot 2 keer, met dezelfde toonhoogte. Onder 1 is oefenen en telt niet mee; erboven gaan de punten keer het tempo.
- **Pauze:** alles staat echt stil en gaat na 3-2-1 op hetzelfde punt verder.
- Nul tot vijf sterren, plus goud. Speel je slecht, dan loopt de zaal leeg. Bij een lege zaal komt de knokploeg (niet bij rustige beelden, bloed uit, of een nummer uit `STIL` in `js/kist/maten.js`).
- Klinkt het niet gelijk (bluetooth): *Toetsen en vertraging* > *Meet mijn vertraging*.

## Bestanden

| Bestand | Wat |
| --- | --- |
| `js/slag/baan.js` | Luistert (maat, slagen, toonhoogte) en maakt per niveau de noten en het cijfer (1 tot 10) |
| `js/slag/delen.js` | Haalt zang, drums, bas en lead uit elkaar en speelt ze op elk tempo |
| `js/slag/werker.js` | Doet dat buiten beeld, in een worker |
| `js/slag/regels.js` | Raken, reeks, punten, zaal, sterren |
| `js/slag/podium.js` | Tekent de baan en de zaal |
| `js/slag/slag.js` | Schermen, geluid, toetsen, uitslag, ranglijst |
| `js/slag/cijfers.js` | De cijfers voor de lijst. Een nummer dat er niet in staat krijgt er een zodra iemand het kiest |
| `css/slag.css` | Vormgeving |
| `supabase/slagwerk.sql` | Ranglijst per nummer, deel en niveau, en de meeste sterren |
| `supabase/ranglijst.sql` | De ranglijsten op de Games-pagina: voetbal, Slagwerk, House Games |

## Ranglijst

De tabellen zijn dicht; alleen `slag_start`, `slag_finish`, `slag_board` en `slag_home` zijn er voor leden. Het spel wordt in de browser beoordeeld, dus de database kan een score niet bewijzen. Ze weigert alleen wat niet kan: te snel klaar, meer punten dan de noten waard zijn, een ronde twee keer inleveren. Daarom levert Slagwerk geen credits op.
