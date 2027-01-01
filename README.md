# De Koersvrouw

**Kijkt vooruit. Pluist het uit.**

Voorspeller en ranglijst voor het vrouwenwielrennen, als app voor je beginscherm. Werkt ook offline.

- `app.html`: de rekenaar (voorspelling, analyse, invullen, test). `ranglijst.html`: ranglijst.
- `maak-site.mjs` maakt de andere pagina's: `index.html`, `koersen.html`, `uitslagen.html`, `over.html`, `uitleg.html`, `404.html` en alles in `koersen/` en `analyses/`. Pas die niet met de hand aan. Opmaak: `site.css` en `app.css`.
- `uitslagen.js`, `nieuw.js`, `weer.js`, `rangdata.js`: gegevens. `model.js`, `passend.js`: berekening.
- Iets aangepast? Draai `node maak-rang.mjs && node maak-analyses.mjs && node maak-site.mjs && node maak-sw.mjs`, anders krijgen telefoons de update niet.

## Nieuwe uitslagen
`.github/workflows/uitslagen.yml` draait zes keer per dag. `haal-uitslagen.mjs` haalt nieuwe uitslagen van vrouwenkoersen op bij UCI DataRide (`uci.mjs`) en zet ze in `nieuw.js`. Daarna worden de ranglijst, de analyses, de pagina's en `sw.js` opnieuw gemaakt en gaat de app online. Handmatig starten kan bij Actions, "Uitslagen ophalen", Run workflow.

Het terrein van een koers zonder bekende route is een schatting.

## Analyses
`verslag.js` schrijft de analyses uit de gegevens. `finish.js` (gemaakt met `maak-finish.mjs`) bevat hoeveel rensters elke oudere koers uitreden; nieuwe uitslagen krijgen dat getal meteen mee.

## Webadres
De app staat op https://www.koersvrouw.nl. Het bestand `CNAME` regelt die koppeling; laat het staan.

## Ranglijst
`maak-rang.mjs` maakt `rangdata.js` bij elke nieuwe uitslag opnieuw. `rangbasis.json` bevat de afgesloten seizoenen t/m 2025 en het terrein van oudere koersen; laat dat bestand staan. Het nieuwe seizoen begint bij de eerste WorldTour- of ProSeries-koers.
