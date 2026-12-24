# TEGENSLAG en de Games-pagina

Een duel met twee drukplaten en een prop papier. Eigen spelregel: na vier keer terugslaan is je **tegenslag** geladen, een slag die 1,4 keer zo snel is en gespiegeld wegkaatst.

## Standen

| Stand | Hoe het werkt |
|---|---|
| Eindeloze editie | Tegen de drukpers. Elke twee punten een nieuwe editie die sneller is en iets verandert (smalle plaat, twee proppen, mist, tocht). Drie levens. |
| Openbaar duel | Wachtrij, automatisch gekoppeld, kleedkamer, wie het eerst zeven punten heeft. |
| Besloten duel | Kamer met een code van zes tekens of een uitnodigingslink (`?duel=CODE`). Nergens openbaar te zien. |

Besturing: W/S, pijltjes, muis of vinger. Spatie of klikken zet de tegenslag klaar, Esc is pauze of (in een duel) opgeven.

## Bestanden

| Bestand | Taak |
|---|---|
| `js/games/tegenslag-engine.js` | De regels. Geen DOM, klok of `Math.random`: hetzelfde begingetal en dezelfde invoer geven altijd dezelfde score. |
| `js/games/arena.js` | Tekenen op canvas en besturing. |
| `js/games/duel.js` | Verbinding met een online duel. |
| `js/games/tegenslag.js` | Speelscherm: aftellen, pauze, wachtrij, kleedkamer, intro, uitslag. |
| `js/games/games.js` | De pagina: ranglijsten, uitslagen, uitnodigingen, spelcijfers op profielen. |
| `css/games.css` | Vormgeving van pagina en speelscherm. |
| `supabase/games-tegenslag.sql` | Tabellen, rechten en functies. Kan veilig opnieuw worden uitgevoerd. |
| `supabase/functions/game-score/` | Speelt een eindeloze ronde na en bewaart de score. |

`supabase/functions/game-score/engine.js` **moet een exacte kopie zijn** van `js/games/tegenslag-engine.js`. Verander je de regels, kopieer het bestand dan en publiceer de functie opnieuw, anders worden scores afgekeurd.

Een nieuw spel erbij: een kaart in `#games-view`, een eigen bestand in `js/games/` en een eigen waarde in de kolom `game` van `game_records`.

## Synchronisatie van duels

Er is geen spelserver; de database is de scheidsrechter.

1. Tussen twee platen vliegt de prop in een rechte lijn. De server bewaart alleen zo'n traject: beginpunt, snelheid en begintijd. Beide browsers rekenen daaruit dezelfde baan uit.
2. Komt de prop bij jouw plaat, dan meldt je browser de hoogte van je plaat. De server berekent zelf waar de prop is en beslist raak of mis.
3. De nieuwe stand gaat via een privékanaal van Supabase Realtime (`duel:<id>`) naar beide spelers.
4. De bewegingen van de platen gaan via `duel:<id>:live`, hoogstens acht keer per seconde. Die zijn alleen voor het beeld en tellen niet mee.
5. De browser voorspelt de slag alvast, zodat er geen vertraging te zien is, en schuift bij als de server iets anders zegt.
6. Klokken worden gelijkgezet met het snelste antwoord van de server.

Dat is één keer schrijven per slag, dus ongeveer één keer per seconde, en nooit per beeld. Valt Realtime weg, dan haalt de browser de stand elke 0,7 seconde op.

**Wegvallen:** elke speler meldt zich om de drie seconden. Na 8 seconden stilte ziet de ander "weggegaan", na 15 seconden wint die. Na een herlaadde pagina kun je binnen die tijd verder. Verlaten kamers worden opgeruimd zodra iemand anders een kamer maakt of gaat zoeken.

## Beveiliging

- Row Level Security op alle zes tabellen. Browsers mogen nergens schrijven, alleen vastgelegde functies aanroepen.
- Een duel is alleen leesbaar voor de twee spelers; hetzelfde geldt voor de kanalen. Spelers kunnen geen valse stand versturen.
- De server keurt onmogelijke bewegingen, te vroege en te late meldingen af. Dubbele meldingen doen niets.
- Eén plek in de wachtrij per account. Codes raden stopt na tien pogingen per minuut.
- Bij de eindeloze stand stuurt de browser geen score maar wat de speler deed. De server speelt dat na met een begingetal dat hij zelf uitgaf.
- De servicesleutel staat alleen in de omgeving van de edge function.

## Testverslag (24 december 2026)

**Lokale testopstelling**, met de echte migratie in een lokale Postgres, nagemaakte Realtime en 45 tot 72 ms kunstmatige vertraging:

- 76 van 76 databasetests geslaagd (wachtrij, vreemden, direct schrijven, valsspelen, uitslag, revanche, weggaan, besloten kamers, codes raden, wegvallen, opruimen, records).
- Twee sessies naast elkaar: koppelen, kleedkamer, volledig duel tot 7-3, revanche, verbinding kwijt en terug, opgeven, verdergaan na herladen, besloten kamer met goede en foute code, spelen zonder Realtime.
- Verschil in de plaats van de prop tussen beide schermen, op een veld van 1000 breed: doorgaans 7, in 90% van de tijd hoogstens 11. Zonder Realtime ook doorgaans 7, maar met korte uitschieters tot ruim 400.
- Eindeloos: gespeeld tot het einde, score nagespeeld en bewaard. Geknoeide rondes worden geweigerd.
- Toetsenbord, nagebootste aanraking, pauze, Engels, verminderde beweging, breedtes 390, 890 en 1440.
- Muziek loopt door bij zes wisselingen van pagina en tijdens een spel: één keer geladen, nooit gepauzeerd.

**Echte database**, in een transactie die daarna is teruggedraaid: twee accounts koppelen, starten en terugslaan werkt; direct schrijven, een valse score, een vreemde die meekijkt en een valse stand worden geweigerd. Bezoekers zonder account krijgen overal een weigering.

**Niet getest:** een duel tussen twee echte ingelogde accounts via de echte Realtime-verbinding, het bewaren van een score met een echt account, en spelen op een echte telefoon.

## Bekende grenzen

- Een programma dat perfect mikt binnen de regels is niet te herkennen.
- Het spel zelf is niet te spelen met een schermlezer; de menu's werken wel met het toetsenbord.
- In een kleine community kan de wachtrij leeg zijn. Een besloten duel werkt dan beter.
- Bij veel vertraging (meer dan ongeveer een halve seconde) kan een slag zichtbaar worden teruggedraaid.
- Sluit iemand het tabblad, dan merkt de ander dat pas na 8 tot 15 seconden.
