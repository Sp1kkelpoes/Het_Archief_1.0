# House Games: spellen, rain, tips en levels

Alles gaat om dezelfde credits als bij [Rewards](KIST.md). Het is speelgeld: niet te koop, niet uit te betalen. De database (`supabase/huis.sql`, uitvoeren na `kist.sql`) beslist elke uitkomst; de pagina laat hem alleen zien.

## De spellen

| Spel | Hoe | Terug op lange termijn |
|---|---|---|
| Crash (samen) | Stap uit voordat de duif wordt neergeschoten. Vanzelf uitstappen kan ook. | ongeveer 99% |
| Het Rad (samen) | Rood of wit keer 2, de ster keer 14 | 93% |
| Plinko | 8, 12 of 16 rijen, drie risico's | 98 tot 99% |
| Keno | 1 tot 10 nummers van de 40, tien getrokken | 96 tot 100% |
| Blackjack | Bank past op 17, blackjack betaalt 3 op 2, dubbelen en splitsen (tot vier handen) | hangt van je spel af |
| Drakentoren | Negen rijen, vijf niveaus | 98% |
| Mijnen | 25 vakken, 1 tot 24 mijnen | 98,5% |
| Upgrade | Credits of een eigen voorwerp ruilen voor iets duurders | 95% |

Inzet: vanaf 1 credit, zonder maximum; je kunt nooit meer inzetten dan je hebt. Met Upgrade kun je tot voorwerpen van 10 miljoen komen; de kleinste kans is 0,01%. Een toren, mijnenveld of blackjackhand blijft staan als je de pagina sluit.
De uitbetalingen staan op twee plekken die gelijk moeten blijven: `huis__tables()` in de SQL en `TABLES` in `regels.js`.

Rondes van Crash en Het Rad lopen alleen als iemand kijkt. Er is geen aparte server of cronjob nodig.

## Eerlijk spel

- Alleen spelen: jouw server-seed, jouw eigen seed en een teller. Vooraf zie je de hash (SHA-256) van de server-seed. Vraag je nieuwe seeds, dan wordt de oude zichtbaar en rekent de pagina je oude inzetten na. Dat kan niet zolang er nog een spel openstaat.
- Samen spelen: elke ronde heeft een eigen seed. De hash staat er al voordat er wordt ingezet, de seed verschijnt na afloop. Klik op een oude uitslag om hem na te rekenen.
- De som is HMAC-SHA256; zie `js/huis/eerlijk.js`.

## Rain

Elk half uur, twee minuten lang, met 50 credits in de pot. Iedereen kan de pot aanvullen. Wie meedoet krijgt een deel naar level en inzet van de laatste zeven dagen. Doet niemand mee, dan spoelt de pot weg en begint de volgende weer bij 50.

Meedoen kan pas na een controlevraag: vier scheve tekens overtypen of, wie dat liever heeft, een som. De database maakt de vraag en kijkt het antwoord na; naar de browser gaan alleen losse penstreken in willekeurige volgorde. Een fout antwoord geeft een nieuwe vraag, hooguit twaalf per rain. Het houdt simpele scripts tegen, geen vastberaden programmeur.

Een admin typt `/rain` in de chat, of `/rain 500` om er iets extra's in te doen (tot 100.000). De database controleert die rol.

## Tips en credits van een admin

Het muntje naast een naam in de chat geeft die persoon credits. In het Admin Panel stel je met de schuif of het getal een bedrag in en druk je op − of +.

## Veiligheid

Alle tabellen (`huis_*`) hebben RLS en zijn voor niemand direct leesbaar. Leden mogen dertien functies aanroepen; alles met `huis__` is intern. Inzetten blijven veertien dagen bewaard, rondes drie dagen.
