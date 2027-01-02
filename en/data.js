var ORD = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
var ENG = s => [[/^Ronde van Vlaanderen/, 'Tour of Flanders'], [/^Milaan-San Remo/, 'Milan-San Remo'], [/^Ronde van Brugge/, 'Tour of Bruges'], [/^Parijs-Roubaix/, 'Paris-Roubaix'], [/^Waalse Pijl/, 'La Flèche Wallonne'], [/^Luik-Bastenaken-Luik/, 'Liège-Bastogne-Liège'], [/^Ronde van Zwitserland/, 'Tour de Suisse'], [/^Ronde van Romandië/, 'Tour de Romandie'],
  [/^WK veldrijden/, 'Cyclo-cross World Championships'], [/^EK veldrijden/, 'European Cyclo-cross Championships'], [/^NK veldrijden/, 'Dutch Cyclo-cross Championships'], [/^BK veldrijden/, 'Belgian Cyclo-cross Championships'], [/^WK mountainbike/, 'Mountain Bike World Championships'], [/^EK mountainbike/, 'European Mountain Bike Championships'], [/^[NB]K mountainbike/, 'National Mountain Bike Championships'], [/^Olympische Spelen, mountainbike/, 'Olympic Games, mountain bike'],
  [/^EK in Denemarken/, 'European Championships in Denmark'], [/^Olympische Spelen/, 'Olympic Games'], [/^Spelen$/, 'Olympics'], [/^WK$/, 'Worlds'], [/^EK$/, 'Euros'], [/^[NB]K$/, 'Nationals'], [/^WK\b/, 'World Championships'], [/^EK\b/, 'European Championships'], [/^Wereldbeker/, 'World Cup'], [/^Europacup/, 'European Cup'],
  [/ beloften\b/, ' under-23'], [/ junioren\b/, ' juniors'], [/, wegrit/, ', road race'], [/, tijdrit/, ', time trial'], [/, etappe /, ', stage '], [/^Etappe /, 'Stage '], [/^Eindklassement/, 'Overall'], [/, eindklassement/, ', overall'],
  [/Göteborg/, 'Gothenburg'], [/Berlijn/, 'Berlin'], [/Hongkong/, 'Hong Kong'], [/Oostende/, 'Ostend'], [/Brussel$/, 'Brussels'], [/Antwerpen/, 'Antwerp'], [/^de Belgische wielerbond$/, 'Belgian Cycling'], [/^de KNWU$/, 'KNWU, the Dutch cycling federation']
].reduce((a, [r, e]) => a.replace(r, e), s || '');
// Vaste gegevens van de Koersrekenaar: koersen, kalender, parcoursen, bijzonderheden.
// De uitslagen staan in uitslagen.js en komen van UCI DataRide.
const DATA = {
  koersen: {
    "tdu": {"naam":"Tour Down Under","type":"heuvel","niveau":"wwt"},
    "cadel": {"naam":"Cadel Evans Great Ocean Road Race","type":"heuvel","niveau":"wwt"},
    "uae": {"naam":"UAE Tour","type":"klim","niveau":"wwt"},
    "omloop": {"naam":"Omloop Nieuwsblad","type":"kassei","niveau":"wwt"},
    "strade": {"naam":"Strade Bianche","type":"heuvel","niveau":"wwt"},
    "drenthe": {"naam":"Ronde van Drenthe","type":"sprint","niveau":"wwt"},
    "binda": {"naam":"Trofeo Alfredo Binda","type":"heuvel","niveau":"wwt"},
    "msr": {"naam":"Milaan-San Remo","type":"sprint","niveau":"wwt"},
    "brugge": {"naam":"Ronde van Brugge","type":"sprint","niveau":"wwt"},
    "gw": {"naam":"Gent-Wevelgem","type":"sprint","niveau":"wwt"},
    "ddv": {"naam":"Dwars door Vlaanderen","type":"kassei","niveau":"wwt"},
    "rvv": {"naam":"Ronde van Vlaanderen","type":"kassei","niveau":"wwt"},
    "pr": {"naam":"Parijs-Roubaix","type":"kassei","niveau":"wwt"},
    "amstel": {"naam":"Amstel Gold Race","type":"heuvel","niveau":"wwt"},
    "fleche": {"naam":"Waalse Pijl","type":"heuvel","niveau":"wwt"},
    "lbl": {"naam":"Luik-Bastenaken-Luik","type":"heuvel","niveau":"wwt"},
    "vuelta": {"naam":"Vuelta","type":"klim","niveau":"wwt"},
    "itzulia": {"naam":"Itzulia","type":"heuvel","niveau":"wwt"},
    "burgos": {"naam":"Vuelta a Burgos","type":"klim","niveau":"wwt"},
    "london": {"naam":"RideLondon Classique","type":"sprint","niveau":"wwt"},
    "britain": {"naam":"Tour of Britain","type":"heuvel","niveau":"wwt"},
    "suisse": {"naam":"Ronde van Zwitserland","type":"klim","niveau":"wwt"},
    "cph": {"naam":"Copenhagen Sprint","type":"sprint","niveau":"wwt"},
    "giro": {"naam":"Giro d'Italia","type":"klim","niveau":"wwt"},
    "tdf": {"naam":"Tour de France Femmes","type":"klim","niveau":"wwt"},
    "lorient": {"naam":"Classic Lorient","type":"heuvel","niveau":"wwt"},
    "romandie": {"naam":"Ronde van Romandië","type":"klim","niveau":"wwt"},
    "simac": {"naam":"Simac Ladies Tour","type":"sprint","niveau":"wwt"},
    "chong": {"naam":"Tour of Chongming Island","type":"sprint","niveau":"wwt"},
    "guangxi": {"naam":"Tour of Guangxi","type":"heuvel","niveau":"wwt"},
    "scandinavie": {"naam":"Tour of Scandinavia","type":"heuvel","niveau":"wwt"}
  },
  uitslagen: [],   // wordt hieronder gevuld uit uitslagen.js (officieel, UCI DataRide)
  kalender: [
    {"koers":"tdu","start":"2027-01-22","eind":"2027-01-24"},
    {"koers":"cadel","start":"2027-01-30","eind":"2027-01-30"},
    {"koers":"uae","start":"2027-02-03","eind":"2027-02-06"},
    {"koers":"omloop","start":"2027-02-27","eind":"2027-02-27"},
    {"koers":"strade","start":"2027-03-06","eind":"2027-03-06"},
    {"koers":"binda","start":"2027-03-14","eind":"2027-03-14"},
    {"koers":"msr","start":"2027-03-20","eind":"2027-03-20"},
    {"koers":"brugge","start":"2027-03-25","eind":"2027-03-25"},
    {"koers":"gw","start":"2027-03-28","eind":"2027-03-28"},
    {"koers":"ddv","start":"2027-03-31","eind":"2027-03-31"},
    {"koers":"rvv","start":"2027-04-04","eind":"2027-04-04"},
    {"koers":"pr","start":"2027-04-11","eind":"2027-04-11"},
    {"koers":"amstel","start":"2027-04-18","eind":"2027-04-18"},
    {"koers":"fleche","start":"2027-04-21","eind":"2027-04-21"},
    {"koers":"lbl","start":"2027-04-25","eind":"2027-04-25"},
    {"koers":"burgos","start":"2027-05-06","eind":"2027-05-09"},
    {"koers":"itzulia","start":"2027-05-14","eind":"2027-05-16"},
    {"koers":"giro","start":"2027-05-29","eind":"2027-06-06"},
    {"koers":"cph","start":"2027-06-12","eind":"2027-06-12"},
    {"koers":"suisse","start":"2027-06-16","eind":"2027-06-20"},
    {"koers":"tdf","start":"2027-07-30","eind":"2027-08-07"},
    {"koers":"britain","start":"2027-08-11","eind":"2027-08-15"},
    {"koers":"lorient","start":"2027-08-21","eind":"2027-08-21"},
    {"koers":"romandie","start":"2027-09-10","eind":"2027-09-12"},
    {"koers":"vuelta","start":"2027-10-03","eind":"2027-10-10"},
    {"koers":"chong","start":"2027-10-12","eind":"2027-10-14"}
  ],
  // Wat de uitslag beïnvloedde, uit nieuwsberichten.
  // nietGestart = afwezigen die al vóór de start bekend waren. Alleen dat telt mee in de test.
  bijzonderheden: [
    {"koers": "omloop", "datum": "2026-02-28", "tekst": "Big crash in the finale, involving an estimated 20 riders. Cloudy, with some wind and a little rain.", "nietGestart": [], "bron": "cyclingnews.com"},
    {"koers": "strade", "datum": "2026-03-07", "tekst": "Vollering and Ferrand-Prévot had mechanical trouble. Their chasing group then took a wrong turn and was out of it. Dry weather.", "nietGestart": [], "bron": "cyclingnews.com, tour-magazin.de"},
    {"koers": "msr", "datum": "2026-03-21", "tekst": "Heavy crash on the descent of the Cipressa: Niewiadoma abandoned and Le Court lost all chance. Longo Borghini (ill) and Vos did not start.", "nietGestart": ["Elisa Longo Borghini", "Marianne Vos"], "bron": "cyclinguptodate.com, cyclingnews.com"},
    {"koers": "rvv", "datum": "2026-04-05", "tekst": "Reusser and Le Court suffered fractures in a crash. Kopecky lost the help of Wiebes after an incident on the Koppenberg. Vos and Niewiadoma did not start.", "nietGestart": ["Marianne Vos", "Katarzyna Niewiadoma"], "bron": "cyclingnews.com, procyclinguk.com"},
    {"koers": "pr", "datum": "2026-04-12", "tekst": "Balsamo abandoned after punctures. Brand crashed after hitting a spectator. Reusser and Le Court were missing because of the crash in Flanders.", "nietGestart": ["Marlen Reusser", "Kimberley Le Court"], "bron": "cyclingnews.com, cyclingwest.com"},
    {"koers": "vuelta", "datum": "2026-05-09", "tekst": "Vos broke her collarbone. Rüegg abandoned as race leader after a crash on stage 2.", "nietGestart": [], "bron": "cyclingweekly.com"},
    {"koers": "giro", "datum": "2026-06-07", "tekst": "Wiebes won stage 1, but was removed from the race because her bike was too light. Ferguson abandoned after a crash on stage 1.", "nietGestart": [], "bron": "cyclingnews.com, Reuters"},
    {"koers": "tdf", "datum": "2026-08-09", "tekst": "Reusser crashed on the final stage and dropped from the podium to outside the top 10.", "nietGestart": [], "bron": "cyclingweekly.com"},
    {"koers": "tdf", "datum": "2025-08-03", "tekst": "Reusser abandoned on stage 1 already, ill.", "nietGestart": [], "bron": "cyclingnews.com"}
  ],
  // Parcours als cijfers van 0 tot 10: [sprint, kasseien, gravel, korte hellingen, lange klimmen].
  // Eigen inschatting op basis van de route. Koersen zonder profiel krijgen dat van hun type.
  profiel: {"tdu": [3, 0, 0, 7, 3], "cadel": [5, 0, 0, 6, 0], "uae": [3, 0, 0, 1, 8], "omloop": [4, 7, 0, 5, 0], "strade": [1, 1, 9, 8, 1], "drenthe": [7, 6, 1, 2, 0], "binda": [4, 0, 0, 7, 1], "msr": [7, 0, 0, 5, 0], "brugge": [10, 1, 0, 0, 0], "gw": [8, 3, 2, 4, 0], "ddv": [5, 6, 0, 5, 0], "rvv": [2, 8, 0, 7, 0], "pr": [3, 10, 0, 0, 0], "amstel": [3, 0, 0, 8, 1], "fleche": [0, 0, 0, 9, 3], "lbl": [1, 0, 0, 9, 4], "vuelta": [0, 0, 0, 5, 9], "itzulia": [2, 0, 0, 8, 4], "burgos": [1, 0, 0, 5, 8], "london": [9, 0, 0, 3, 0], "britain": [5, 0, 0, 6, 2], "suisse": [1, 0, 0, 6, 7], "cph": [10, 0, 0, 0, 0], "giro": [1, 0, 0, 5, 9], "tdf": [1, 0, 0, 6, 9], "lorient": [5, 0, 1, 6, 0], "romandie": [1, 0, 0, 6, 7], "simac": [8, 1, 0, 3, 0], "chong": [10, 0, 0, 0, 0], "guangxi": [6, 0, 0, 5, 0]},
  parcours: {
    "cadel": "134.8 km (2027). From Geelong to the coast, past Torquay and Bells Beach. Then twice up Challambra Crescent, a climb of 830 metres.",
    "omloop": "137.6 km (2026). Cobbled sectors and Flemish climbs, with a harder finale over Tenbosse and Parikeberg.",
    "strade": "133 km and 2,226 metres of climbing (2026). Eleven gravel sectors, 32.6 km in total. Steep final climb in Siena.",
    "msr": "156 km and 1,334 metres of climbing (2026). Cipressa and Poggio just before the finish.",
    "gw": "135 km (2026). Kemmelberg and three unpaved sectors, last 35 km almost flat.",
    "ddv": "130 km (2027). New course with eleven climbs and six cobbled sectors.",
    "rvv": "164.1 km (2026). Nine climbs and six cobbled sectors, mostly in the last 45 km.",
    "pr": "143.1 km (2026). Twenty cobbled sectors, finish on the velodrome.",
    "lbl": "156 km and 2,830 metres of climbing (2026). Ten climbs, La Roche-aux-Faucons 13 km from the finish.",
    "fleche": "Finish at the top of the Mur de Huy.",
    "tdf": "Nine stages, 1,156 km and 17,665 metres of climbing (2027). Team time trial in London, finale on the Puy de Dôme: 11.3 km at 7.8%."
},
  // Etappes 2027 die al bekend zijn: [route, terrein, km, bijzonderheid]. Terrein is een inschatting op basis van de route.
  // Rondes die hier niet staan krijgen het terrein van de vorige editie, tot de route bekend is.
  etappes: {
    tdu: [
      ["Glenelg – Victor Harbor", "heuvel", 144.7, "Nettle Hill is 22 km from the finish."],
      ["Christies Beach – Willunga Hill", "klim", 116.4, "Finish at the top of Willunga Hill."],
      ["Norwood – Stirling", "heuvel", 136.2, ""]
    ],
    giro: [
      ["Viareggio – Viareggio", "sprint", 124, "1,200 metres of climbing."],
      ["Massa – Genoa", "heuvel", 139, "2,100 metres of climbing."],
      ["Cogorno – Viadana", "sprint", 171, "1,350 metres of climbing, mostly at the start."],
      ["Credaro – Passo della Presolana", "klim", 131, "3,500 metres of climbing, final climb of 11 km at 5.4%."],
      ["Cassano d'Adda – Cassano d'Adda", "sprint", 140, "Almost flat."],
      ["Bergamo – Madesimo", "klim", 137, "3,550 metres of climbing, final climb of 19.3 km at 6.3%."],
      ["Carugate – Rho", "sprint", 147, "1,000 metres of climbing."],
      ["Valdigne", "tijdrit", 11, "Uphill time trial, 500 metres of climbing."],
      ["Saint-Pierre – Courmayeur", "klim", 132, "3,950 metres of climbing."]
    ],
    tdf: [
      ["Leeds – Manchester", "sprint", 86, "1,400 metres of climbing."],
      ["Manchester – Sheffield", "heuvel", 154, "2,800 metres of climbing, three steep climbs near the end."],
      ["London", "ploegentijdrit", 18, ""],
      ["Le Touquet – Calais", "sprint", 123, "Cap Blanc-Nez is 12 km from the finish."],
      ["Neufchâtel-en-Bray – Magnanville", "sprint", 161, "1,940 metres of climbing, uphill finish."],
      ["Orléans – Bourges", "sprint", 138, "820 metres of climbing."],
      ["Nevers – La Loge des Gardes", "klim", 155, "Final climb of 6.7 km at 7.1%."],
      ["La Bourboule – Clermont-Ferrand", "heuvel", 151, "3,000 metres of climbing."],
      ["Clermont-Ferrand – Puy de Dôme", "klim", 170, "3,840 metres of climbing, final climb of 11.3 km at 7.8%."]
    ]
  },
  // Terrein van etappes zoals vooraf bekend (voorbeschouwingen van organisatie en wielermedia). Alleen hiermee is de etappetest eerlijk.
  terreinVooraf: { tdf2026: "sprint sprint heuvel tijdrit heuvel heuvel klim sprint klim", giro2026: "sprint sprint sprint tijdrit klim heuvel heuvel klim klim", vuelta2026: "heuvel heuvel sprint heuvel heuvel klim klim", uae2026: "sprint sprint sprint klim",
    tdf2025: "heuvel sprint sprint sprint heuvel klim heuvel klim klim", giro2025: "tijdrit heuvel sprint klim sprint heuvel klim heuvel", vuelta2025: "ploegentijdrit heuvel sprint heuvel klim sprint klim", uae2025: "sprint sprint klim sprint",
    tdf2024: "sprint sprint tijdrit heuvel sprint heuvel klim klim", giro2024: "tijdrit sprint heuvel heuvel heuvel heuvel klim klim", vuelta2024: "ploegentijdrit sprint heuvel sprint klim klim heuvel klim", uae2024: "sprint sprint klim sprint" },
  // Hoogste leeftijd voor het jongerenklassement (editie 2026). Anders 22.
  jongerengrens: { tdf: 23, uae: 23, suisse: 25, burgos: 24, romandie: 24 },
  // Plaats van de finish (ongeveer), voor het weer. Alleen eendagskoersen.
  plaats: {"cadel": [-38.15, 144.36], "omloop": [50.83, 4.02], "strade": [43.32, 11.33], "drenthe": [52.72, 6.48], "binda": [45.89, 8.66], "msr": [43.82, 7.78], "brugge": [51.21, 3.22], "gw": [50.81, 3.18], "ddv": [50.89, 3.43], "rvv": [50.85, 3.6], "pr": [50.69, 3.18], "amstel": [50.86, 5.79], "fleche": [50.52, 5.24], "lbl": [50.63, 5.57], "cph": [55.68, 12.57], "lorient": [47.91, -3.33], "guangxi": [22.82, 108.32]},
  // Transfers voor 2027 uit wielermedia (Cycling Weekly, Wielerrevue, Cyclingnews, Rouleur), niet van de UCI.
  // Vervallen vanzelf zodra uitslagen.js de ploegen van 2027 bevat.
  transfers: {
    "Paula Blasi": "Movistar", "Katarzyna Niewiadoma": "Lidl-Trek", "Ally Wollaston": "Lidl-Trek", "Blanka Vas": "Lidl-Trek", "Julia Kopecký": "Lidl-Trek", "Arlenis Sierra Canadilla": "Lidl-Trek",
    "Shirin van Anrooij": "Canyon-SRAM", "Lucinda Brand": "Canyon-SRAM", "Steffi Häberlin": "Canyon-SRAM", "Georgia Baker": "Canyon-SRAM",
    "Cédrine Kerbaol": "SD Worx-Protime", "Axelle Dubau-Prevot": "SD Worx-Protime", "Carina Schrempf": "SD Worx-Protime",
    "Yara Kastelijn": "Human Powered Health", "Letizia Paternoster": "Human Powered Health", "Marta Lach": "Human Powered Health",
    "Femke Markus": "Visma-Lease a Bike", "Maike van der Duin": "Visma-Lease a Bike", "Cecilie Uttrup Ludwig": "Uno-X Mobility", "Usoa Ostolaza": "Uno-X Mobility", "Gaia Realini": "Picnic PostNL"
  },
  // rensters die niet meer koersen
  gestopt: [
    {"naam":"Grace Brown","sinds":"2025-01-01"},
    {"naam":"Christine Majerus","sinds":"2025-01-01"},
    {"naam":"Ellen van Dijk","sinds":"2026-01-01"}
  ]
};
if (typeof module !== "undefined") {
  const pak = f => { try { return require(f); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; } };
  globalThis.UCI = pak("./uitslagen.js"); globalThis.WEER = pak("./weer.js"); globalThis.UCI_NIEUW = pak("./nieuw.js"); globalThis.FINISH = pak("./finish.js");
}
// Zonder uitslagen.js (zoals in de geplande taak) zijn alleen de vaste gegevens hierboven er
if (typeof UCI === "undefined" || !UCI) globalThis.UCI = { namen: [], geboren: [], ploegNamen: [], ploegen: {}, koersen: {}, uitslagen: [] };
// Uitslagen die de geplande taak ophaalde (nieuw.js) toevoegen
if (typeof UCI_NIEUW !== "undefined" && UCI_NIEUW && !UCI.samen) {
  const N = UCI_NIEUW, nr = new Map(UCI.namen.map((n, i) => [n, i])), id = i => { const n = N.namen[i]; if (!nr.has(n)) { nr.set(n, UCI.namen.length); UCI.namen.push(n); UCI.geboren.push(N.geboren[i]); } return nr.get(n); };
  const sl = u => u[0] + u[1] + u[2] + (u[7] || 0), al = new Set(UCI.uitslagen.map(sl));
  for (const k in N.koersen) UCI.koersen[k] = UCI.koersen[k] || N.koersen[k];
  for (const u of N.uitslagen) if (!al.has(sl(u))) UCI.uitslagen.push([...u.slice(0, 4), u[4].map(id), u[5].map(id), ...u.slice(6)]);
  UCI.uitslagen.sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
  for (const j in N.ploegen) { const l = UCI.ploegen[j] = UCI.ploegen[j] || []; N.ploegen[j].forEach((x, i, a) => { if (i % 2) return; const p = N.ploegNamen[a[i + 1]]; let q = UCI.ploegNamen.indexOf(p); if (q < 0) q = UCI.ploegNamen.push(p) - 1; l.push(id(x), q); }); }
  UCI.samen = true;
}
DATA.gezien = typeof UCI_NIEUW !== "undefined" && UCI_NIEUW ? UCI_NIEUW.gezien || {} : {};
DATA.weer = typeof WEER !== "undefined" ? WEER : {};
for (const k in UCI.koersen) DATA.koersen[k] = DATA.koersen[k] || { naam: UCI.koersen[k].naam };
DATA.geboren = new Map(UCI.namen.map((n, i) => [n, UCI.geboren[i]]));
// ploeg per jaar: DATA.ploeg("Demi Vollering", "2026")
const PLOEG = {};
for (const j in UCI.ploegen) { const m = PLOEG[j] = new Map(), l = UCI.ploegen[j]; for (let i = 0; i < l.length; i += 2) m.set(UCI.namen[l[i]], UCI.ploegNamen[l[i + 1]].trim()); }
// Zonder gegevens voor dat jaar: de ploeg van het laatste bekende jaar, met de transfers eroverheen.
const NETJES = { "TEAM SD WORX - PROTIME": "SD Worx-Protime", "FDJ UNITED - SUEZ": "FDJ United-Suez", "LIDL - TREK": "Lidl-Trek", "UAE TEAM ADQ": "UAE Team L'IMAD", "LIV-ALULA-JAYCO": "Liv AlUla Jayco",
  "TEAM VISMA | LEASE A BIKE": "Visma-Lease a Bike", "AG INSURANCE - SOUDAL TEAM": "AG Insurance-Soudal", "CANYON//SRAM ZONDACRYPTO": "Canyon-SRAM", "EF EDUCATION - OATLY": "EF Education-Oatly", "MOVISTAR TEAM": "Movistar",
  "HUMAN POWERED HEALTH": "Human Powered Health", "FENIX-PREMIER TECH": "Fenix-Premier Tech", "LABORAL KUTXA - FUNDACION EUSKADI": "Laboral Kutxa", "VOLKERWESSELS CYCLING TEAM": "VolkerWessels", "UNO-X MOBILITY": "Uno-X Mobility",
  "TEAM PICNIC POSTNL": "Picnic PostNL", "COFIDIS WOMEN TEAM": "Cofidis", "CANYON//SRAM": "Canyon-SRAM", "UAE TEAM L'IMAD": "UAE Team L'IMAD" };
// Ploegnaam leesbaar maken; landen (bij landenteams) weglaten
const LAND = /^(poland|spain|united states|italy|france|germany|netherlands|belgium|great britain|australia|canada|switzerland|china|uzbekistan|colombia|mexico|thailand|vietnam|norway|denmark|sweden|austria|new zealand|south africa|ukraine|japan|kazakhstan|luxembourg|slovenia|czechia|czech republic|ireland|israel|cuba|chile|brazil|argentina|costa rica|guatemala|mauritius)$/i;
const ploegnaam = p => LAND.test(p) ? "" : /[a-zà-ÿ]/.test(p) ? p : p.replace(/\p{L}+/gu, w => w.length < 4 && !/^(TOP|RED|DAS|PIE|MAT|SKY)$/.test(w) ? w : w[0] + w.slice(1).toLowerCase());
DATA.ploegnaam = p => NETJES[p] || ploegnaam(p);
DATA.ploeg = (naam, jaar) => {
  const laatst = Object.keys(PLOEG).sort().pop(), j = PLOEG[jaar] ? jaar : laatst;
  // Nog niet gestart dit jaar? Dan de transfer, en anders de ploeg van vorig jaar
  const p = (PLOEG[jaar] && PLOEG[jaar].get(naam)) || (jaar > "2026" && (DATA.transfers[naam] || (PLOEG[jaar - 1] && PLOEG[jaar - 1].get(naam)))) || (jaar > laatst && PLOEG[j] && PLOEG[j].get(naam)) || "";
  return NETJES[p] || ploegnaam(p);
};
// gefinisht = hoeveel rensters de koers uitreden; wie daarna in starters staat, viel uit. 0 = onbekend
DATA.uitslagen = UCI.uitslagen.map(([koers, datum, niveau, type, top, rest, start, etappe, , , tijden, fin]) => ({ tijden: tijden || null, gefinisht: fin || (typeof FINISH !== "undefined" && FINISH && FINISH[[koers, datum, niveau, etappe || 0].join(" ")]) || (tijden && tijden.length > 20 ? tijden.length : 0), koers, datum, start: start || datum, niveau, type, etappe,
  podium: top.map(i => UCI.namen[i]), starters: top.concat(rest).map(i => UCI.namen[i]), bron: "UCI DataRide" }));
// Het eindklassement noemt alleen wie de ronde uitreed. Wie onderweg uitviel, halen we uit de etappes.
{
  const et = {}; for (const u of DATA.uitslagen) if (u.etappe) (et[u.koers] = et[u.koers] || []).push(u);
  for (const u of DATA.uitslagen) if (/^(wwt|pro)$/.test(u.niveau) && u.start !== u.datum && et[u.koers]) {
    const al = new Set(u.starters), erbij = []; for (const e of et[u.koers]) if (e.datum >= u.start && e.datum <= u.datum) for (const r of e.starters) if (!al.has(r)) { al.add(r); erbij.push(r); }
    if (erbij.length) { u.gefinisht = u.gefinisht || u.starters.length; u.starters = u.starters.concat(erbij); }
  }
}
// De Omloop der Kempen heet sinds 2025 ook naar Simac, maar is niet de Simac Ladies Tour
for (const u of DATA.uitslagen) if (u.koers === "simac" && u.niveau === "klein") u.koers = "zlm-omloop-der-kempen-ladies";
// Koersen onder de WorldTour (ProSeries en klasse 1): laatste editie met minstens 20 WorldTour-rensters.
// De datum komt uit kalender.js. Staat de koers daar niet in, dan schatten we: 52 weken na de vorige.
// Niet op het programma van 2027. Komt zo'n koers terug in kalender.js, dan verschijnt hij vanzelf weer.
const NIET_MEER = new Set(["santos-tour-down-under-women-s-one-day-race"]);
DATA.overig = (() => {
  if (!DATA.uitslagen.length) return [];
  // Kijk ruim een jaar terug, zodat de lijst in januari niet leeg is
  const laatste = {}, vanaf = new Date(Date.parse(DATA.uitslagen[DATA.uitslagen.length - 1].datum) - 400 * 864e5).toISOString().slice(0, 10), wt = new Set(), vast = new Set(DATA.kalender.map(k => k.koers));
  for (const u of DATA.uitslagen) if (u.datum >= vanaf) { if (u.niveau === "wwt") u.starters.forEach(r => wt.add(r)); if ((u.niveau === "pro" || u.niveau === "klein") && u.type !== "tijdrit" && !/chrono/.test(u.koers)) laatste[u.koers] = u; }
  return Object.values(laatste).filter(u => !vast.has(u.koers) && u.starters.filter(r => wt.has(r)).length >= 20).map(u => {
    const d = new Date(Date.parse(u.datum) + 364 * 864e5).toISOString().slice(0, 10);
    DATA.koersen[u.koers].type = DATA.koersen[u.koers].type || u.type;
    const x = typeof KALENDER !== "undefined" && KALENDER.koersen.find(x => x[4] === u.koers && x[0] > u.datum);
    return { koers: u.koers, start: x ? x[0] : d, eind: x ? x[0] : d, tot: x ? x[1] : d, geschat: true, zeker: !!x, pro: u.niveau === "pro", vorige: u.starters };
  }).filter(k => k.zeker || !NIET_MEER.has(k.koers));
})();
for (const u of DATA.uitslagen) if (u.etappe) { const r = DATA.uitslagen.find(x => x.niveau === "wwt" && x.koers === u.koers && x.datum.slice(0, 4) === u.datum.slice(0, 4)); if (r) u.start = r.start; }
// Kampioenschappen heten bij de UCI elk jaar anders; hier krijgen ze een korte Nederlandse naam
for (const k of Object.values(DATA.koersen)) {
  const w = /Jeux Olympiques|Olympic Games/.test(k.naam) ? "Olympische Spelen" : /European Championships/.test(k.naam) && /Road/.test(k.naam) ? "EK" : /World Championships/.test(k.naam) && /Road/.test(k.naam) ? "WK" : "";
  if (w) k.naam = w + (/beloften/.test(k.naam) ? " beloften" : /junioren/.test(k.naam) ? " junioren" : "") + (/tijdrit|ITT/.test(k.naam) ? ", tijdrit" : ", wegrit");
}
for (const k of Object.values(DATA.koersen)) { k.nl = k.naam; k.naam = ENG(k.naam); }
