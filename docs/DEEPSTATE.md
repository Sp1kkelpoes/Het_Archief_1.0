# DeepState in de chat (editie-34)

Typ `@deepstate` of `/deepstate` met een vraag, net als bij GEM. Hij liegt over alles en geeft meestal Lars de schuld.

DeepState is een eigen, klein taalmodel (GPT-2-vorm, zelf getraind). Hij draait op de pc van de eigenaar, niet op een server.

## Aan en uit

- **Aan:** dubbelklik `archief.bat` in de map van DeepState en laat het venster open. Gekker: `archief.bat 1.4`.
- **Vanzelf:** een snelkoppeling in de opstartmap van Windows (`Win+R`, `shell:startup`) start hem geminimaliseerd na het inloggen. Niet meer willen: verwijder daar "DeepState - Het Archief".
- **Uit:** sluit het venster of zet de pc uit. Binnen 25 seconden weigert de database nieuwe vragen; open pagina's tonen het binnen 45 seconden, of meteen als iemand `@` typt.
- Staat hij uit, dan staat er **niet beschikbaar** en blijft de vraag in het invoervak staan.

## Hoe het werkt

1. De site roept `deepstate_ask` aan. De vraag komt in de chat en in `deepstate_jobs`.
2. De pc (`archief.py`) vraagt elke 1,5 tot 4 seconden via `deepstate_claim` of er iets klaarstaat. Dat telt ook als teken van leven.
3. De pc bedenkt een antwoord op de processor (ongeveer een halve seconde) en plaatst het met `deepstate_answer`.

De pc belt altijd zelf naar buiten. Er staat geen poort open en het adres van de pc is nergens te zien.

- Er is geen vragenlimiet. Vragen worden een voor een beantwoord; na 2 minuten vervallen ze.
- Alleen ingelogde gebruikers kunnen vragen stellen. Wie gemute is niet.
- Hij ziet alleen de vraag zelf, niet de rest van de chat.
- Links, mailadressen en telefoonnummers haalt `archief.py` uit de antwoorden.

## Sleutel

`archief_sleutel.txt` in de map van DeepState bewijst dat het echt die pc is. Niet delen en niet in deze repo zetten; de database kent alleen de hash. Nieuwe sleutel: verwijder het bestand, draai `python archief.py sleutel` en zet de hash in `deepstate_host` (zie onderaan `supabase/deepstate.sql`).

`messages.bot = 'deepstate'` onderscheidt hem van GEM; `is_gem` betekent sindsdien "geschreven door een bot". GEM leest de berichten van DeepState in zijn geschiedenis nog als eigen berichten.
