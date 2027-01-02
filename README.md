# De Koersvrouw

**Kijkt vooruit. Pluist het uit.**

Voorspeller en ranglijst voor het vrouwenwielrennen, als app voor je beginscherm. Werkt ook offline.

- `app.html`: de rekenaar (voorspelling, analyse, invullen, test). `ranglijst.html`: ranglijst.
- `maak-site.mjs` maakt de andere pagina's: `index.html`, `koersen.html`, `uitslagen.html`, `over.html`, `uitleg.html`, `404.html` en alles in `koersen/` en `analyses/`. Pas die niet met de hand aan. Opmaak: `site.css` en `app.css`.
- `uitslagen.js`, `nieuw.js`, `weer.js`, `rangdata.js`: gegevens. `model.js`, `passend.js`: berekening.
- Iets aangepast? Draai `node maak-rang.mjs && node maak-profieldata.mjs && node maak-analyses.mjs && node maak-site.mjs && node maak-engels.mjs && node maak-sw.mjs`, anders krijgen telefoons de update niet.

## Engels
De site is standaard Nederlands. Het taalmenu bovenin gaat naar de Engelse versie in `en/`, met dezelfde adressen. `maak-engels.mjs` maakt die uit dezelfde bouwbestanden, met de vertalingen in `engels.txt`. Pas `en/` niet met de hand aan. Verander je een Nederlandse tekst, pas dan ook `engels.txt` aan, anders stopt `maak-engels.mjs` met een lijst van wat niet klopt. Engelse namen van koersen staan bovenin `maak-engels.mjs`.

## Koerskalender
`haal-kalender.mjs` zet alle koersen onder de WorldTour in `kalender.js`, met datum en klasse (bron: Domestique). Draait mee met de uitslagen. De WorldTour-koersen staan in `data.js`, WK en EK in `haal-kalender.mjs`.

## Startlijsten
`haal-startlijsten.mjs` haalt de startlijsten van wegkoersen in de komende drie weken op (bron: Domestique) en zet ze in `startlijsten.js`. Draait mee met de uitslagen. Site en rekenaar gebruiken een lijst pas als minstens 80% van de ploegen vier of meer namen heeft. Controleren of de namen kloppen: `node haal-startlijsten.mjs test 2026`.

Voor de andere disciplines doet `haal-disciplinestartlijsten.mjs` dit, met lijsten van ChronoRace (Wereldbekers), de UEC (EK's), de sites van de Wereldbeker veldrijden en de Superprestige, en de KNWU en Belgian Cycling (NK en BK veldrijden). De NK-lijst telt pas als de inschrijving dicht is; `node haal-disciplinestartlijsten.mjs nk` laat zien wie er nu op staat. Ze komen in `disciplines/startlijsten.json`. Controleren: `node haal-disciplinestartlijsten.mjs test`.

## Veldrijden
- `haal-disciplines.mjs` haalt de uitslagen (UCI DataRide) en `haal-disciplinekalender.mjs` de kalender (uci.org). Beide draaien mee met de andere uitslagen en bewaren alles in `disciplines/`.
- `disciplinemodel.mjs` rekent de kansen uit. Afstellen: `node stel-disciplines-af.mjs cross`, de uitkomst hoort in `disciplines/model.json`. Het laatste seizoen dient alleen als test.
- `maak-disciplines.mjs` maakt de pagina's, `disciplinenamen.mjs` de Nederlandse namen. De dag van de vrouwen bij een NK of WK van meer dagen staat in `DAG`.

- Mountainbike, BMX en baanwielrennen doen we bewust niet.

## Weer
`haal-weerbericht.mjs` haalt de verwachting voor crossen en eendagskoersen in de komende week bij Open-Meteo en zet die in `disciplines/weer.json`. `weerzin.mjs` maakt er een zin van. Het weer telt niet mee in de kansen: getest op 48 crossen, zonder winst. Ook een tweede rekenwijze met kortere vorm en ondergrond is getest (2024-25 t/m 2026-27): geen winst, dus niet gebruikt. Open-Meteo is alleen gratis voor niet-commercieel gebruik.

## Taal
Waarom de site bestaat: gelijkwaardige aandacht voor de koersen van de vrouwen. Schrijf nooit dat ze minder voorspelbaar zijn. Gebruik "vrouwen", niet "dames", en liever "de rensters" of "de koers" dan steeds "vrouwenwielrennen".

## Nieuwe uitslagen
`.github/workflows/uitslagen.yml` draait zes keer per dag. `haal-uitslagen.mjs` haalt nieuwe uitslagen van vrouwenkoersen op bij UCI DataRide (`uci.mjs`) en zet ze in `nieuw.js`. Daarna worden de ranglijst, de analyses, de pagina's en `sw.js` opnieuw gemaakt en gaat de app online. Handmatig starten kan bij Actions, "Uitslagen ophalen", Run workflow.

Het terrein van een koers zonder bekende route is een schatting.

## Analyses
`verslag.js` schrijft de analyses uit de gegevens. `finish.js` (gemaakt met `maak-finish.mjs`) bevat hoeveel rensters elke oudere koers uitreden; nieuwe uitslagen krijgen dat getal meteen mee.

## Zelf voorspellen
`maak-voorspellen.mjs` maakt `voorspellen.html`: bezoekers kiezen hun top 3 voor een koers op de weg of in het veld, strepen rensters weg en delen een kaart. Elke koerspagina heeft een knop ernaartoe. Keuzes staan alleen op het apparaat van de bezoeker. Koersen van de laatste 21 dagen blijven in de pagina staan voor de punten: 5 voor de goede plek, 2 voor een andere plek op het podium. De rekenaar (`app.html`) staat niet meer in het menu, maar bestaat nog voor wie zelf uitslagen wil invullen.

## Webadres
De app staat op https://www.koersvrouw.nl. Het bestand `CNAME` regelt die koppeling; laat het staan.

## Ranglijst
`maak-rang.mjs` maakt `rangdata.js` bij elke nieuwe uitslag opnieuw. `rangbasis.json` bevat het terrein van oudere koersen; laat dat bestand staan. Alle seizoenen worden elke keer met dezelfde formule uitgerekend. Het nieuwe seizoen begint bij de eerste WorldTour- of ProSeries-koers.

Voor het veldrijden maakt `crossranglijst.mjs` de stand en `maak-disciplines.mjs` de pagina `veldrijden/ranglijst.html`. De ploegen komen uit `disciplines/ploegen.json`. `haal-crossploegen.mjs` haalt ze op uit de UCI-ranking en de deelnemerslijsten van de Wereldbekers; staat iemand daar niet in, dan telt de ploeg op de weg.

## Profielen
`maak-profieldata.mjs` rekent voor de top 100 van de weg en van het veldrijden de score per maand uit (`profieldata.json`, niet in de repo). `maak-profielen.mjs` maakt daar `rensters/` van, als onderdeel van `maak-site.mjs`, en `profielen.js` met de links voor `ranglijst.html`. `profiel.js` tekent de lijngrafiek. Bovenaan staan de drie beste uitslagen van het jaar: daar telt hoe groot de koers was, niet hoe lang geleden. Wie ooit een pagina kreeg, houdt die zolang ze in een ranglijst staat.

## Nieuwsbrief
`maak-nieuwsbrief.mjs` (aangeroepen door `maak-site.mjs`) zet concepten in `nieuwsbrief/`, met een overzicht op www.koersvrouw.nl/nieuwsbrief/. De pagina's zijn openbaar maar staan nergens gelinkt en niet in zoekmachines. Er is een weekmail op dinsdag, een mail de dag voor een WorldTour-koers en een mail de dag erna, zodra de uitslag er is. Bij een ronde gaat het om de dag voor de start en de dag na de laatste etappe.
De gele vakken vult de schrijver op de pagina in; die tekst blijft op het eigen apparaat. Lege vakken vallen uit de mail. Op de dag van versturen maakt `uitslagen.yml` een issue voor de eigenaar, bewust zonder label: elk label start de routetaak in Claude. Abonnees staan nooit in deze repo. Een andere dag bekijken: `VANDAAG=2027-03-05 node maak-site.mjs` in een kopie van de map.

## Routes
`.github/workflows/routes.yml` kijkt elke dag of Domestique of Cyclingnews een ontbrekende route heeft (`node zoek-routes.mjs`, zonder Claude). Zo ja, dan maakt GitHub een issue met het label `route`. Dat label start een taak in Claude, die de route controleert, op de site zet en het issue sluit. Per koers komt er één issue per jaar.

Een route toevoegen:
1. Bevestig de route bij een tweede bron: de organisatie, Cyclingnews, Tour Magazin of een ander wielermedium. Let op het jaar en op de vrouwenkoers. Nooit iets invullen uit een ander jaar, de mannenkoers of op de gok. Is een ronde nog niet compleet, wacht dan.
2. Ronde: in `data.js` bij `etappes` per etappe `["Start – Finish", terrein, km, bijzonderheid]`, met Nederlandse plaatsnamen waar die bestaan. Terrein: sprint, heuvel, klim, kassei, tijdrit of ploegentijdrit. Hoogtemeters als "2.100 hoogtemeters.", alleen als een bron ze geeft.
3. Eendagskoers: in `data.js` bij `parcours` de tekst met afstand en `(jaar)`. Pas `profiel` alleen aan als het karakter echt verandert.
4. In `parcours.js` bij de koers: `jaar`, `bron`, en `km`, `p` en `h` (eendagskoers) of `etappes` (ronde). De uitleg staat bovenin dat bestand. Onbekende klimmen weglaten, en `zwaarst` en oude gegevens van een vorig jaar weghalen.
5. Zet van elke nieuwe zin in `data.js` en `parcours.js` een Engelse vertaling in `engels.txt`, met `~` voor de Nederlandse en `+` voor de Engelse regel. `maak-engels.mjs` waarschuwt als er een ontbreekt. Losse hoogtemeters vertaalt het zelf.
6. `node zoek-routes.mjs controle`, daarna de bouwregel bovenaan. "Wie past bij deze koers?" volgt vanzelf uit de etappes.
