# Voetbal

Een 3D-voetbalspel op de Games-pagina, elf tegen elf, dat begint met gewone voetbalregels en eindigt als chaos-simulatie. Alles in de categorie Chaos is per kamer uit te zetten.

## Het spel

- **Eén speler:** je bent de hele wedstrijd dezelfde voetballer. In de lobby kies je je plek (1 tot en met 10). De keeper en alle andere spelers doen het zelf: vrijlopen, dekken, passen, schieten en keepen.
- **Wedstrijd:** normaal, alleen strafschoppen, of beide (gelijkspel wordt een strafschoppenserie). Twee helften, van kant wisselen in de rust.
- **Regels:** aftrap, inschoppen (vanaf de zijlijn wordt getrapt, niet gegooid, en harder dan een gewone pass), corners, doeltrappen, buitenspel (uit te zetten), vrije trappen, strafschoppen, voordeel, geel, twee keer geel en rood. De strengheid van de scheidsrechter is instelbaar.
- **Samen spelen:** tot acht mensen, vier per team. De rest zijn bots, of GEM (Gemini) als trainer. Meedoen kan met een code, een link (`?voetbal=CODE`) of een open kamer, ook halverwege.
- **Besturing:** lopen met WASD of de pijlen, Shift is rennen (armen naar achteren). Rechtermuis of E schiet en schopt, linkermuis slaat en passt als je de bal hebt, T vraagt de bal, Q is een hoge bal (langer ingedrukt is harder of verder). F tackelt. Ctrl of C is een sliding: vasthouden glijdt door tot je adem op is (30 seconden), er is geen andere wachttijd. Spatie springt, Z is slap over het veld, N is uitkleden (shirt, dan broek; de onderbroek blijft aan), K belt de knokploeg en dubbel K rijdt de bus zelf het veld op. De muis bepaalt de richting; tijdens het laden laat een lijn met pijltjes zien waar de bal heen gaat. Op een telefoon: links op het scherm slepen, rechts de knoppen.
- **Dode ballen:** passen hoeft nooit. Bij aftrap, inschop, corner, doeltrap en vrije trap loop je gewoon weg met de bal; doe je zeven seconden niets, dan blijft hij aan je voet en gaat het spel door. Alleen een strafschop moet je nemen. Neemt de ander hem, dan mag je de bal stelen met een tackle of sliding, of de nemer uitschakelen: dan is de bal van iedereen. Strafschoppen niet.
- **Oppakken:** het muiswiel (of J) pakt wie je aankijkt binnen twee meter: speler, bot, scheidsrechter, knokploeg of dode. Je sleept hem aan zijn enkel mee. Rechtermuis vasthouden tilt hem op en laadt de worp (ruim een seconde tot vol), linkermuis gooit waar je kijkt, tot ongeveer 27 meter ver. Nog eens het muiswiel laat los. Wie geraakt wordt gaat ook om. Een gepakte speler komt los door op springen te rammen, en anders vanzelf na 5,5 seconden; een bot na 18. Bij een strafschop kan het niet. Op een telefoon wordt Slap dan Pak.
- **Sliding met de bal:** de bal blijft aan je voet, ook in een bocht. Schieten of passen haalt je uit de sliding.
- **Doel:** de bal botst op palen, lat en net. Bij een doelpunt zie je eerst ruim een seconde de bal in het net, dan de maker. De balk noemt de snelheid en hoe hij erin ging.
- **Dansjes:** Tab vasthouden, aanwijzen, loslaten. Lopen of schieten stopt het dansje. Floss is een bekende dansstap, de andere bewegingen zijn zelf bedacht of algemeen.
- **Instellingen:** tandwiel of O. Elke actie heeft twee eigen toetsen. Verder kwaliteit, schaduw, publiek, shader, camera, slappe spelers, softbody, gore (0 tot 10), namen en richten. Alles blijft in de eigen browser staan.
- **Ctrl + W** sluit in een gewoon venster het tabblad. Op volledig scherm vangt het spel die toets in Chrome en Edge op.
- **Camera:** V wisselt tussen over de schouder, eerste persoon en televisie. In de eerste twee kijk je rond met de muis; de browser houdt de muis dan vast, Escape laat los. Op een telefoon staat de televisiecamera aan.
- **Kleren:** iedereen draagt wat in de kleedkamer gekozen is (zie `KIST.md`).
- **Muziek:** 29 nummers uit de eigen bibliotheek (`SONGS` in `voetbal.js`, het vierde getal is hoe hard het bestand gemiddeld is, zodat alles even luid klinkt), voor iedereen op hetzelfde moment. Eigen schuif in de instellingen; praat er iemand, dan zakt de muziek naar de helft. Eigen knoppen voor uit en voor het volgende nummer; overslaan geldt alleen voor jezelf.

## 666

Typ 666 tijdens de wedstrijd en je krijgt een wapen; nog een keer 666 of G doet het weg. Alleen met een toetsenbord.

- B vasthouden opent het wapenwiel: kalasjnikov, shotgun, minigun, sniper, Desert Eagle, katana, granaten, bazooka en mes. Cijfers 1 tot en met 9, X en het muiswiel wisselen ook.
- Linkermuis vuurt, R herlaadt, een leeg magazijn herlaadt vanzelf. De middelste muisknop houdt een doel vast als er niemand voor je staat om op te pakken, en springt door als dat is uitgeschakeld.
- De rechtermuisknop richt over de korrel, de sniper heeft een scope. Dan is de spreiding 28% van normaal en loop je op 60% snelheid; dat zit in de spelregels, dus iedereen rekent ermee.
- H wisselt bij kalasjnikov, shotgun en Desert Eagle tussen semi en auto. Semi is per schot harder en zuiverder.
- Mes, katana, bijl en knuppel laad je op door te blijven drukken; loslaten slaat. Vol is ruim tweeënhalf keer zo hard.
- Mes en katana gooi je met de rechtermuisknop, onbeperkt: vasthouden haalt uit, loslaten gooit. Een mes kan ook met een tik (hooguit ruim twee per seconde, maar zachter) en is na een halve seconde vol; een katana moet je eerst uithalen, vol na bijna een seconde, en daarna duurt het bijna een seconde voor de volgende. Met H gooit de linkermuisknop ook. Een katana gaat door mensen heen en blijft in de grond staan.
- In de eigen camera's telt hoogte mee: hoofd, romp en benen zijn aparte treffers.
- Iedereen heeft 100 levens. Je eigen leven en adem staan linksonder; boven iedereen dichtbij hangt een levensbalk. Dood blijft dood tot de wedstrijd voorbij is; lijken blijven liggen, bloeden na en zijn te vertrappen. Zonder het vliegtuig is de wedstrijd klaar als een heel team is uitgeschakeld.
- Wapens werken voor iedereen in de wedstrijd. Schade en verloren ledematen rekent de runner uit; bloed, darmen en resten maakt elke browser zelf. Ook schoppen, slaan en stampen doet schade: een volle uithaal gooit iemand meters weg of doodt hem.
- Bloed op het gras is een laag op de grafische kaart: het vloeit uit, blijft in het gras hangen, droogt op en wordt meegesleept door lichamen, schoenen en de bal. Het kost niets tot de eerste druppel.
- Bij `prefers-reduced-motion` zijn er geen slappe lichamen, geen darmen, weinig druppels en geen bloed op het scherm.

## Chaos

- **Knokploeg:** om de paar minuten, of als iemand belt (daarna 50 seconden wachten). De bus rijdt bots omver, laat 10 tot 60 man met knuppels, bijlen en geweren uit en haalt de rest weer op. Wie belt, stuurt ze op de tegenstander af. Uit zichzelf raakt de knokploeg nooit een mens. Zit er een speler achter het stuur, dan is niemand veilig.
- **Knokpartijen:** na een overtreding, een botsing of een harde schop gaan twee man met de vuisten omhoog op elkaar af. Anderen doen soms mee.
- **Illuminati-luchtaanval:** het twaalfde wapen in het wiel, een telefoon. Klikken belt. Je kijkt dan 22 seconden uit een vliegende driehoek en laat acht ladingen vallen: een knokploeg aan parachutes, een nitraatbom, vuurwerk of een rookbom. Daarna neemt niemand 60 seconden op. Je eigen man blijft staan bellen en vangt een derde van de schade; gaat hij dood, dan is het voorbij.
- **Publiek:** gooit vuurwerk, messen en aanstekers. Staat een team ver achter, dan is er een grote kans op een bestorming. Soms verliest de scheidsrechter zijn hoofd.
- **Front voor de Vierkante Bal:** een verzonnen terreurgroep met zwaarden. Wie zij doden is zijn hoofd kwijt. Bewust zonder land, geloof of echte organisatie; laat dat zo.
- **Hooligans met zwaarden:** springen een paar keer per wedstrijd met twee tot vier man over de boarding en gaan voor hoofden.
- **Hartaanvallen en spasmes:** bots grijpen naar hun borst of liggen te schokken met schuim op hun mond. Sommigen staan weer op.
- **Schaduwagenten:** met knuppels vanaf de tribune, sneller als er rellen zijn. Ze slaan iedereen, ook hooligans en de knokploeg.
- **Vliegtuig:** zijn er weinig spelers over, dan dropt het nieuwe aan parachutes. De oude lijken blijven liggen. Staat dit aan, dan wordt geen team definitief uitgemoord.
- **Instorting van een speler:** een bot rouwt soms bij een dode ploeggenoot en trekt daarna huilend een mes of vuurwapen. Met een echt mes van achteren gaat de keel door; dat kunnen mensen ook.
- **Instorten:** een bot heeft 0,1% kans per seconde om neer te vallen. De ambulance krijgt hem overeind, en daarna gaat het alsnog mis.
- **Onzinregels:** wisselen elke paar minuten (dubbele doelpunten, reuzenbal, maan, ijs, corner is strafschop, bal ontploft).
- **Stemmen:** de browser spreekt zelf (`speechSynthesis`), er gaat niets naar een spraakdienst. De muziek zakt weg zolang iemand praat. Zinnen worden ter plekke gemaakt; wie pijn heeft geeft een complot de schuld. Gesprekken tussen spelers schrijft Gemini via `voetbal-praat`, hooguit eens per 55 seconden per kamer. Gemini krijgt alleen aantallen, nooit namen of tekst van spelers.
- **Na afloop:** de opruimploeg (te slaan met een klik) en De Archiefbode, een krant uit wat er in jouw browser gebeurde.
- **Doelcamera:** een klein scherm als de bal bij het doel komt, en de herhaling begint in het doel. Uit te zetten.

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
| `js/games/voetbal-stem.js`, `voetbal-krant.js` | wat ze roepen, en de krant |
| `supabase/functions/voetbal-praat/` | gesprekken tussen spelers, geschreven door Gemini |
| `supabase/functions/voetbal-gem/` | wat GEM als trainer zegt en kiest |

## Het mensmodel

De lichamen komen van het basismodel van [MakeHuman](https://github.com/makehumancommunity/makehuman), vrijgegeven onder CC0. Verhoudingen, gezichten, kleren, haar en beweging zijn van onszelf. Iedereen draagt altijd kleren.

## Getest (25 december 2026)

Editie 21: 72 controles op oppakken, slepen, gooien, loskomen, de inschop en het opladen van worpen, plus alle eerdere proeven opnieuw en 12 hele wedstrijden met bots. In de browser met echte knoppen: oppakken, een dode slepen, vol gooien (27,3 meter), iemand omver gooien, katana en mes opladen, de inschop, televisiecamera en de knoppen op een telefoonscherm. Met twee spelers op de testserver: elkaar oppakken, losrammen en gooien, met op beide schermen hetzelfde. Niet getest: over het echte internet, en op een echte telefoon.

Editie 19: 923 controles op stelen, weglopen, semi en auto, opladen, gooien en 900 schoten op doel (geen bal door het net), plus 24 hele wedstrijden met alleen bots, de helft met alle chaos. In de browser: slappe wapens, opladen, gooien, sliding met bal, stelen bij een inworp, doelpunt, schuim, een inval, instellingen in het Engels en een smal scherm.

Eerder:

96 controles op de luchtaanval, 116 op de spelregels, 551 op wapens, dansjes, hoogte en momentopnamen, 401 op richten, 53 op chaos, 18 op bus rijden, slaan en zakmes, 13 op bendes, vliegtuig en keel (in negen hele wedstrijden), 6 op doorglijden, 4 op het lezen van Gemini's antwoord, en 81 op database en rechten.

In de browser met een nagemaakte server: de luchtaanval met alle ladingen, een bende van 60, richten in de eerste en derde persoon, bus bellen en rijden, uitkleden, naruto-run, doorglijden, strafschoppen met wapens, doelcamera en herhaling, instorten, bestorming, de opruimploeg, de krant, en gesprekken met een nagemaakte Gemini.

Niet getest: het geluid op het gehoor, een echte telefoon, meer dan twee mensen tegelijk, en het vasthouden van de muis in een gewoon browservenster (het testvenster weigert dat; daar werkt de reserve zonder vasthouden).
