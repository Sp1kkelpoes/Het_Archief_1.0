# Maximum en wachtruimte (editie-29)

SQL: `supabase/wachtruimte.sql`. Code: `checkSiteAdmission` en `waitForTurn` in `js/app.js`.

- Standaard mogen er **60 mensen tegelijk** binnen. De owner past dat aan in het Admin Panel (2 tot en met 180).
- Is het vol, dan sta je in de rij: wie het eerst komt, gaat het eerst. De pagina vraagt elke 6 seconden of je aan de beurt bent. Verversen kost je je plek niet, 3 minuten weg wel.
- **Admins en de owner komen altijd binnen**, ook als het vol is.
- Uitloggen geeft je plek meteen vrij, een dichtgeklapte laptop na 75 seconden.

## Waar 60 vandaan komt

Het gratis plan van Supabase staat 200 open realtime-verbindingen en ongeveer 100 realtime-berichten per seconde toe. Elk open tabblad is een verbinding. Een chatbericht telt een keer voor iedereen die binnen is: met 60 mensen en een bericht per seconde zijn dat er 60. Een volle voetbalwedstrijd met acht mensen gebruikt er zo'n 90, een kleine veel minder. Het is een schatting, niet gemeten met echte bezoekers. Met een betaald plan kan het getal omhoog.

De grens zit in de database, maar houdt alleen de pagina tegen. Het is een drukteregelaar, geen beveiliging.
