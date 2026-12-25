# Snijzaal

Zandbak in 3D: één pop van vlees, een kast gereedschap, vrij snijden. Eigen spel met een eigen pop, zaal en gereedschap. Alles draait in de browser; er gaat niets naar de database.

| Bestand | Wat |
|---|---|
| `js/games/snijzaal.js` | scherm, knoppen, gereedschap, muis en aanraking |
| `js/games/snijzaal-lijf.js` | zacht lijf (punten en klonten) en de vrije snede door het vel |
| `js/games/snijzaal-leven.js` | staan, pijn, hart, bloed, wonden, vuur, vorst, zuur, sterven en terugkomen |
| `js/games/snijzaal-vlees.js` | shader: huid, vet, spier, bot, organen en wonden |
| `js/games/snijzaal-zaal.js` | de zaal, licht, bloed op vloer en tafel, vuur en rook |
| `js/games/pop.bin` | de pop: 13.608 hoekpunten, 569 punten, gemaakt met `tools/mens/popmake.py` |
| `js/games/voetbal-bloed.js` | bloedstroom, gedeeld met Voetbal |

- Het spel wordt pas geladen als iemand op **Naar de snijzaal** klikt.
- Een snede is een vlak: driehoeken worden gedeeld, het gat wordt gesloten en het nieuwe vlak krijgt de anatomie van die plek. Losse stukken worden eigen lijven.
- Keuzes (gereedschap, bloed, geluid) staan alleen in `localStorage` onder `ha-snijzaal`.
- De pop is een volwassen dummy uit MakeHuman (CC0) en houdt altijd een broek aan.
