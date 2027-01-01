// Het rekenmodel. Draait in de browser en in Node.
// Idee: een plaats bij de eerste 20 levert punten op. Recente koersen en koersen op vergelijkbaar
// terrein tellen zwaarder. De punten worden gedeeld door hoe vaak een renster startte,
// zodat vaak starten zonder resultaat niet loont. Daaruit volgen de winstkansen.
const Model = (() => {
  // Afgesteld op seizoen 2022 tot en met 2025 (etappes: 2024 en 2025). Seizoen 2026 is alleen gebruikt om te testen.
  const STANDAARD = {
    halfwaarde: 180,      // na zoveel dagen telt een uitslag nog half mee
    zelfdeKoers: 3,       // extra gewicht voor dezelfde koers in een eerder jaar
    scherpte: 2.2,        // hoger = favorieten krijgen meer kans
    basis: 0.2,           // remt rensters af die pas een of twee keer gestart zijn
    verrassing: 0.06,     // deel van de kans dat over alle starters gelijk wordt verdeeld
    tijd: 0, tijdschaal: 60,   // hoeveel een tijdsverschil meetelt, en na hoeveel seconden dat verzadigt
    vorm: 0, vormtijd: 30, vormterrein: 0, ploeg: 0,   // wat de koersanalyses toevoegen: vorm van de renster en van haar ploeg
    ditmaal: 1, stand: 0,      // extra gewicht voor etappes uit dezelfde ronde, en hoe zwaar de tussenstand telt
    vast: 5, winst: { sprint: 10, kassei: 30, heuvel: 40, klim: 80, tijdrit: 40, ploegentijdrit: 20 },   // seconden die per etappe nog te winnen zijn
    breedte: 3, fijn: .5, // hoe ruim parcoursen op elkaar mogen lijken, en hoe zwaar het fijne profiel telt
    punten: [10, 7, 5, 4, 3.4, 3, 2.6, 2.2, 1.9, 1.6, 1.4, 1.2, 1, .9, .8, .7, .6, .5, .4, .3],
    niveau: { wwt: 1, top: .5, pro: .3, klein: .05, etappe: .4 }
  };
  // Eigen instellingen voor etappes en nevenklassementen. "zelfde" = welke uitslagen van dezelfde ronde extra tellen.
  const DOEL = {
    eind: { vorm: .3, vormterrein: 1, ploeg: 1, zelfde: "wwt", tijd: .3, stand: 3, basis: 2, verrassing: .03, niveau: { wwt: 1, top: .8, pro: .3, etappe: .4, etappe2: .1, nk: .2, belofte: .06 } },
    // Koersen onder de WorldTour
    overig: { zelfde: "alle", halfwaarde: 365, scherpte: 1.6, basis: 1, verrassing: .03, zelfdeKoers: 2, niveau: { wwt: .3, top: .3, pro: .5, klein: .06, etappe: .2, belofte: .03, nk: .03 } },
    etappe: { vorm: .4, vormterrein: 1, ploeg: 1, zelfde: "geen", ditmaal: 5, stand: .02, halfwaarde: 365, scherpte: 2.4, basis: .2, verrassing: .2, fijn: 0, niveau: { wwt: .8, pro: .3, klein: .1, top: .1, etappe: .3 },
      lijkt: { sprint: { sprint: 1, kassei: .2, heuvel: .2, klim: .06, tijdrit: .03 }, heuvel: { sprint: .3, kassei: .5, heuvel: 1, klim: 0, tijdrit: .1 }, klim: { sprint: 0, kassei: .2, heuvel: .2, klim: 1, tijdrit: .2 } } },
    punten: { zelfde: "punten", stand: 4, halfwaarde: 365, zelfdeKoers: 3, scherpte: 2.4, basis: 2, verrassing: .03, fijn: 0, niveau: { punten: .8, etappe: .8, pro: .8, klein: .3, junior: .3, belofte: .03 }, rij: { sprint: 1, kassei: .3, heuvel: .5, klim: .25, tijdrit: .1 } },
    berg: { zelfde: "berg", halfwaarde: 540, zelfdeKoers: 3, scherpte: 2.2, basis: 2, verrassing: .2, fijn: 0, niveau: { berg: 1, pro: .5, nk: .3, etappe2: .03 }, rij: { sprint: .03, kassei: .1, heuvel: .5, klim: 1, tijdrit: .2 } },
    jongeren: { zelfde: "jongeren", stand: 1.5, halfwaarde: 180, zelfdeKoers: 8, scherpte: 2.4, basis: 1, verrassing: .1, fijn: 0, niveau: { jongeren: 1, etappe: .03, pro: 1, klein: .45, junior: .5, belofte: .5 } }
  };
  const KLASSEMENT = new Set(["punten", "berg", "jongeren"]);
  // Hoeveel zegt een uitslag op terrein A over terrein B?
  const LIJKT = {
    sprint: { sprint: 1, kassei: .3, heuvel: .12, klim: .03, tijdrit: .03 },
    kassei: { sprint: .3, kassei: 1, heuvel: .5, klim: .2, tijdrit: .1 },
    heuvel: { sprint: .12, kassei: .5, heuvel: 1, klim: .5, tijdrit: .1 },
    klim:   { sprint: .03, kassei: .2, heuvel: .5, klim: 1, tijdrit: .3 },
    tijdrit: { sprint: .03, kassei: .1, heuvel: .15, klim: .3, tijdrit: 1 }
  };
  const TYPEPROFIEL = { sprint: [9, 1, 0, 2, 0], kassei: [5, 7, 0, 4, 0], heuvel: [3, 0, 0, 7, 2], klim: [0, 0, 0, 5, 9] };   // tijdrit heeft geen profiel
  const MAXDAGEN = 1500;
  const dag = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const soort = (data, u) => u.niveau || data.koersen[u.koers].niveau;
  const terrein = (data, u) => u.type || data.koersen[u.koers].type;

  // Kans op een podiumplaats, berekend uit de winstkansen. "rest" is een grote groep kleine kansen.
  function podium(p, rest) {
    return p.map((pi, i) => {
      const and = p.filter((_, j) => j !== i);
      let t = pi + rest * pi + rest * rest * pi;
      for (const [j, a] of and.entries()) {
        const na = 1 - a;
        t += a * pi / na + a * rest / na * pi / na + rest * a * pi / na;
        for (const [k, b] of and.entries()) if (k !== j && na - b > 1e-9) t += a * b / na * pi / (na - b);
      }
      return Math.min(1, t);
    });
  }

  // Tussenstand van een ronde na de etappes die al gereden zijn: achterstand in seconden en punten per plek.
  // Som van de etappetijden met bonificaties (10, 6, 4). Een ploegentijdrit ontbreekt, want die staat niet in de data.
  function stand(data, koers, start, datum) {
    const E = data.uitslagen.filter(u => u.koers === koers && u.niveau === "etappe" && u.datum >= start && u.datum < datum), tijd = new Map(), punten = new Map(); let n = 0;
    for (const u of E) {
      u.podium.forEach((r, i) => punten.set(r, (punten.get(r) || 0) + (u.type === "tijdrit" ? 0 : STANDAARD.punten[i] || 0)));
      if (!u.tijden || u.tijden.length < 21) continue;
      const deel = u.starters.slice(0, u.tijden.length);
      deel.forEach((r, i) => { const x = tijd.get(r) || [0, 0]; tijd.set(r, [x[0] + u.tijden[i] - (u.type === "tijdrit" ? 0 : [10, 6, 4][i] || 0), x[1] + 1]); });
      n++;
    }
    // Alleen wie alle etappes met tijden uitreed is nog in koers
    const l = [...tijd].filter(([, x]) => x[1] === n), min = Math.min(...l.map(([, x]) => x[0]));
    return { n: E.length, tijden: n, achter: new Map(l.map(([r, x]) => [r, x[0] - min])), punten };
  }

  // --- Analyse van gereden koersen ---
  // Hoe groot was de groep die om de zege reed? 1 = solo. null = geen (bruikbare) tijden.
  const groep = u => { if (!u.tijden || u.tijden.length < 10 || !u.tijden.some(t => t > 0)) return null; const i = u.tijden.findIndex(t => t > 0); return i < 0 ? u.tijden.length : Math.max(1, i); };
  const VORMNIVEAU = { wwt: 1, etappe: .7, top: 1, pro: .7 };
  const bewaard = new WeakMap(), sleutel = u => [u.koers, u.datum, u.niveau, u.etappe || 0].join(" ");
  // Hoeveel rensters reden de koers uit? 0 = onbekend. Officiële eendagskoersen hebben alleen tijden van de eerste twintig.
  const uitgereden = u => u.gefinisht || (!u.bron && u.tijden ? u.tijden.length : 0);
  // Vergelijkt een uitslag met wat het model de dag ervoor verwachtte. score > 0 = beter dan verwacht.
  function analyse(data, u) {
    if (bewaard.has(u)) return bewaard.get(u);
    const niv = soort(data, u), et = niv === "etappe", type = terrein(data, u), fin = uitgereden(u), uit = fin && u.starters ? u.starters.slice(fin) : [];
    // analyses.js bevat de verwachting al voor officiële uitslagen. Anders nu berekenen.
    const vast = u.bron && (data.analyses || {})[sleutel(u)], verwacht = new Map(), kans = new Map(), score = new Map();
    if (vast) { vast[0].forEach((i, n) => { if (i >= 0) { verwacht.set(u.starters[i], n + 1); if (n < 10) kans.set(u.starters[i], vast[1][n] / 1000); } }); vast[2].forEach((x, i) => { if (x) verwacht.set(u.starters[i], x); }); }
    else voorspel(data, u.koers, et ? u.datum : u.start || u.datum, { kaal: true, ...(type === "tijdrit" ? { fijn: 0 } : {}), doel: et ? "etappe" : niv === "pro" ? "overig" : "eind", start: et ? u.start : undefined, terrein: TYPEPROFIEL[type] || type === "tijdrit" ? type : "heuvel", alleen: u.starters || undefined })
      .alle.forEach((x, i) => { verwacht.set(x.naam, i + 1); if (i < 10) kans.set(x.naam, x.win); });
    const op = u.starters ? u.starters.slice(0, fin || (u.tijden ? u.tijden.length : 20)) : u.podium;
    op.forEach((r, i) => { const e = verwacht.get(r); if (e && (e <= 25 || i < 20)) score.set(r, Math.max(-1.5, Math.min(1.5, Math.log((e + 3) / (i + 4))))); });
    const a = { groep: groep(u), verwacht, kans, score, uitval: uit };
    bewaard.set(u, a); return a;
  }
  // Vorm: hoe deed een renster het de laatste weken vergeleken met de verwachting? Recente koersen tellen het zwaarst.
  function vorm(data, d, o, type) {
    const m = new Map();
    for (let i = data.uitslagen.length - 1; i >= 0; i--) {
      const u = data.uitslagen[i], oud = d - dag(u.datum), g = VORMNIVEAU[soort(data, u)];
      if (oud > 4 * o.vormtijd) break;
      if (oud <= 0 || !g || terrein(data, u) === "ploegentijdrit") continue;
      const w = g * .5 ** (oud / o.vormtijd) * (1 - o.vormterrein + o.vormterrein * (LIJKT[type] || LIJKT.heuvel)[terrein(data, u)]);
      for (const [r, s] of analyse(data, u).score) { const x = m.get(r) || [0, 0, []]; x[0] += w * s; x[1] += w; x[2].push({ u, x: w * s }); m.set(r, x); }
    }
    return new Map([...m].map(([r, [s, w, door]]) => [r, { v: s / (w + 1), door }]));
  }

  // koers = code uit data.koersen, datum = eerste koersdag. opties.alleen = startlijst, opties.zonder = niet-starters
  // opties.start = eerste dag van de ronde als die al bezig is; datum is dan de dag van de voorspelling. opties.nog = terreinen van de etappes die nog komen.
  // opties.doel = eind, overig (koers onder de WorldTour), etappe, punten, berg of jongeren. Bij een etappe ook opties.terrein.
  function voorspel(data, koers, datum, opties = {}) {
    const doel = opties.doel || "eind", o = { ...STANDAARD, ...DOEL[doel], ...opties }, type = opties.terrein || data.koersen[koers].type;
    // Ligt de koers ver in de toekomst, reken dan alsof de laatste uitslag hooguit 120 dagen oud is
    let d = dag(datum), laatst = 0;
    for (const u of data.uitslagen) { const x = dag(u.datum); if (x < d && x > laatst) laatst = x; }
    if (laatst) d = Math.min(d, laatst + 120);
    const prof = (data.profiel || {})[koers] || TYPEPROFIEL[type], grens = (opties.grens || (data.jongerengrens || {})[koers] || 22);
    const mag = r => doel !== "jongeren" || (data.geboren.get(r) && datum.slice(0, 4) - data.geboren.get(r) <= grens);
    const weg = new Set([...(data.gestopt || []).filter(g => g.sinds <= datum).map(g => g.naam), ...(opties.zonder || [])]);
    const lijst = new Set(opties.alleen || []), P = new Map(), S = new Map(), waarom = new Map();
    const V = o.vorm && !o.kaal ? vorm(data, d, o, type) : null;
    const T = opties.start && opties.start < datum ? stand(data, koers, opties.start, datum) : null;
    for (const u of data.uitslagen) {
      const oud = d - dag(u.datum);
      if (oud <= 0 || oud > MAXDAGEN) continue;      // nooit in de toekomst kijken
      const niv = soort(data, u), t = terrein(data, u);
      if ((doel === "eind" || doel === "overig") && t === "tijdrit") continue;   // tijdritten verbeterden het eindklassement niet
      const q = (niv === "wwt" && (data.profiel || {})[u.koers]) || TYPEPROFIEL[t];
      const deel = u.starters || u.podium;
      if (!opties.alleen && niv === "wwt" && oud < 365) for (const r of deel) lijst.add(r);
      if (!o.niveau[niv]) continue;
      const d2 = o.fijn ? prof.reduce((s, v, i) => s + (v - q[i]) ** 2, 0) : 0, rij = o.rij || (o.lijkt || {})[type] || LIJKT[type];
      const w = o.niveau[niv] * .5 ** (oud / o.halfwaarde) * (KLASSEMENT.has(niv) ? 1 : (o.fijn ? o.fijn * Math.exp(-d2 / (2 * o.breedte ** 2)) : 0) + (1 - o.fijn) * rij[t])
        * (u.koers === koers && (niv === o.zelfde || (o.zelfde === "alle" && !niv.startsWith("etappe"))) ? o.zelfdeKoers : 1)
        * (T && u.koers === koers && niv === "etappe" && u.datum >= opties.start ? o.ditmaal : 1);
      if (w < 1e-4) continue;
      // Tijdsverschil: wie ver voor de gemiddelde top 10 aankomt krijgt meer punten, wie ver erachter zit minder
      const tj = o.tijd && u.tijden && u.tijden.length > 9 ? u.tijden : null, mid = tj ? tj.slice(0, 10).reduce((a, b) => a + b, 0) / 10 : 0, schaal = o.tijdschaal * (u.start !== u.datum && niv === "wwt" ? 3 : 1);
      u.podium.forEach((r, i) => {
        const x = w * o.punten[i] * (tj ? 1 + o.tijd * Math.tanh((mid - (tj[i] ?? mid)) / schaal) : 1); P.set(r, (P.get(r) || 0) + x);
        if (i < 10) { if (!waarom.has(r)) waarom.set(r, []); waarom.get(r).push({ koers: u.koers, etappe: u.etappe, klassement: KLASSEMENT.has(niv) ? niv : "", jaar: u.datum.slice(0, 4), plek: i + 1, x }); }
      });
      for (const r of deel) S.set(r, (S.get(r) || 0) + w);
    }
    // Tussenstand: hoe groter de achterstand en hoe minder etappes nog, hoe kleiner de kans
    const best = T ? Math.max(1, ...T.punten.values()) : 0;
    // Hoeveel seconden er nog te winnen zijn: veel in de bergen, bijna niets op het vlakke
    const nog = opties.nog || [], ruimte = o.vast + nog.reduce((s, t) => s + (o.winst[t] || 0), 0);
    const voorsprong = r => {
      if (!T || !T.n || !o.stand) return 1;
      if (doel === "punten") return (.02 + (T.punten.get(r) || 0) / best) ** (o.stand * T.n / (T.n + (nog.length || 1)));
      if (!T.tijden) return 1;
      const a = T.achter.get(r); if (a === undefined) return 1e-4;
      return Math.exp(-a * o.stand / (doel === "etappe" ? 60 : ruimte));
    };
    const namen = [...lijst].filter(r => !weg.has(r) && mag(r)), g = namen.map(r => ((P.get(r) || 0) / ((S.get(r) || 0) + o.basis)) ** o.scherpte * voorsprong(r) * (V ? Math.exp(o.vorm * (V.get(r)?.v || 0)) : 1));
    // Ploeg in vorm: gemiddelde vorm van de vijf beste ploeggenoten aan de start
    if (V && o.ploeg) { const Q = {}, jr = datum.slice(0, 4), pl = namen.map(r => data.ploeg(r, jr)); namen.forEach((r, i) => { if (pl[i]) (Q[pl[i]] = Q[pl[i]] || []).push([V.get(r)?.v || 0, r]); });
      for (const p in Q) Q[p].sort((a, b) => b[0] - a[0]);
      namen.forEach((r, i) => { if (pl[i]) g[i] *= Math.exp(o.ploeg * Q[pl[i]].filter(x => x[1] !== r).slice(0, 5).reduce((a, x) => a + x[0], 0) / 5); }); }
    const som = g.reduce((a, b) => a + b, 0), n = namen.length;
    const alle = namen.map((naam, i) => ({ naam, win: (1 - o.verrassing) * (som ? g[i] / som : 1 / n) + o.verrassing / n })).sort((a, b) => b.win - a.win);
    const top = alle.slice(0, 25), rest = Math.max(0, 1 - top.reduce((s, r) => s + r.win, 0));
    podium(top.map(r => r.win), rest).forEach((p, i) => {
      // Onderweg in een ronde waren hoge podiumkansen iets te stellig, dus gedempt zolang er nog etappes komen
      top[i].podium = T && nog.length ? Math.max(top[i].win, .9 * p + .012) : p; if (V && V.has(top[i].naam)) top[i].vorm = V.get(top[i].naam); top[i].waarom = (waarom.get(top[i].naam) || []).sort((a, b) => b.x - a.x).slice(0, 3);
    });
    return { lijst: top, alle, stand: T, vorm: V };
  }

  // Voorspel elke WorldTour-koers van een jaar met alleen wat je de dag ervoor wist.
  // startlijst = true: met de echte startlijst. false: alsof die nog niet bekend was.
  function terugtest(data, jaar, opties = {}, startlijst = true) {
    const doel = opties.doel || "eind", vooraf = u => ((data.terreinVooraf || {})[u.koers + u.datum.slice(0, 4)] || "").split(" ")[u.etappe - 1];
    const wt = new Set(); if (doel === "overig") for (const u of data.uitslagen) if (soort(data, u) === "wwt" && u.datum.startsWith(String(jaar))) u.starters?.forEach(r => wt.add(r));
    const kies = u => doel === "overig" ? (u.niveau === "pro" || u.niveau === "klein") && u.type !== "tijdrit" && !/chrono/.test(u.koers) && u.starters.filter(r => wt.has(r)).length >= 20 : doel === "eind" ? soort(data, u) === "wwt" : doel === "etappe" ? u.etappe && u.niveau === "etappe" && (String(jaar) < "2024" || vooraf(u)) : u.niveau === doel;
    // Koers zonder vast terrein: neem dat van de vorige editie, niet van de uitslag die we voorspellen
    const vorige = u => { let t = "heuvel"; for (const x of data.uitslagen) if (x.koers === u.koers && !/^etappe/.test(x.niveau) && x.datum < (u.start || u.datum) && TYPEPROFIEL[x.type]) t = x.type; return t; };
    return data.uitslagen.filter(u => u.datum.startsWith(String(jaar)) && kies(u)).map(u => {
      const { alle } = voorspel(data, u.koers, doel === "etappe" && opties.tijdens !== false ? u.datum : u.start || u.datum, { ...opties, start: doel === "etappe" && opties.tijdens !== false ? u.start : undefined, grens: startlijst ? 99 : undefined, terrein: doel === "etappe" ? vooraf(u) || u.type : doel === "overig" ? vorige(u) : data.koersen[u.koers].type || vorige(u), zonder: u.zonder, alleen: startlijst ? u.starters || u.alleen : undefined });
      const plek = r => alle.findIndex(x => x.naam === r) + 1, w = alle.find(x => x.naam === u.podium[0]);
      return { ...u, podium: u.podium.slice(0, 3), top: alle.slice(0, 5), plekken: u.podium.slice(0, 3).map(plek), kans: w ? w.win : 0 };
    });
  }
  // Hoe goed is een klassement te voorspellen na elke etappe? na = aantal gereden etappes. start weglaten = de voorspelling van vooraf.
  function tijdens(data, jaar, opties = {}, bijwerken = true) {
    const doel = opties.doel || "eind", uit = [];
    for (const u of data.uitslagen.filter(u => u.datum.startsWith(String(jaar)) && u.niveau === (doel === "eind" ? "wwt" : doel) && u.start !== u.datum)) {
      const E = data.uitslagen.filter(x => x.niveau === "etappe" && x.koers === u.koers && x.datum >= u.start && x.datum <= u.datum);
      E.slice(0, -1).forEach((e, i) => {
        const morgen = E[i + 1].datum; if (morgen === e.datum) return;
        const { alle } = voorspel(data, u.koers, bijwerken ? morgen : u.start, { ...opties, start: bijwerken ? u.start : undefined, nog: E.slice(i + 1).map(x => ((data.terreinVooraf || {})[x.koers + x.datum.slice(0, 4)] || "").split(" ")[x.etappe - 1] || "heuvel"), grens: 99, alleen: doel === "jongeren" ? u.starters : E[i + 1].starters, terrein: data.koersen[u.koers].type || "heuvel" });
        const w = alle.find(x => x.naam === u.podium[0]);
        uit.push({ koers: u.koers, datum: u.datum, na: i + 1, nog: E.length - i - 1, bron: u.bron, podium: u.podium.slice(0, 3), top: alle.slice(0, 5), plekken: u.podium.slice(0, 3).map(r => alle.findIndex(x => x.naam === r) + 1), kans: w ? w.win : 0 });
      });
    }
    return uit;
  }
  // Wat voor renster is iemand, en is ze de sterkste van haar ploeg? Berekend uit uitslagen, geen officiële rol.
  // Vergelijkt per terrein haar gemiddelde score van de laatste twee jaar met die van de besten op dat terrein.
  function rollen(data, datum) {
    const d = dag(datum), T = {};
    for (const u of data.uitslagen) {
      const oud = d - dag(u.datum), niv = soort(data, u), t = terrein(data, u);
      if (oud <= 0 || oud > 850 || KLASSEMENT.has(niv) || /^(junior|belofte|nk)$/.test(niv) || t === "ploegentijdrit") continue;
      const m = T[t] = T[t] || new Map(), w = niv === "wwt" || niv === "etappe" || niv === "top" ? 1 : .3;
      (u.starters || u.podium).forEach((r, i) => { const x = m.get(r) || [0, 0]; x[0] += w * (i < u.podium.length ? STANDAARD.punten[i] || 0 : 0); x[1] += w; m.set(r, x); });
    }
    const R = new Map();
    for (const t in T) {
      const l = [...T[t]].map(([r, [p, n]]) => [r, p / (n + 2)]).sort((a, b) => b[1] - a[1]), top = l.slice(0, 10).reduce((s, x) => s + x[1], 0) / 10;
      for (const [r, x] of l) { if (!R.has(r)) R.set(r, {}); R.get(r)[t] = x / top; }
    }
    return naam => {
      const l = Object.entries(R.get(naam) || {}).sort((a, b) => b[1] - a[1]);
      if (!l.length || l[0][1] < .15) return "";
      if (l[0][1] > .6 && l.filter(x => x[1] > l[0][1] * .7).length > 2) return "allrounder";
      return { sprint: "sprinter", kassei: "klassiekerrenster", heuvel: "heuvelrenster", klim: "klimmer", tijdrit: "tijdrijdster" }[l[0][0]];
    };
  }
  function rapport(t) {
    const n = t.length, tel = f => t.filter(f).length;
    return { n, winnaar1: tel(x => x.plekken[0] === 1), winnaar5: tel(x => x.plekken[0] > 0 && x.plekken[0] <= 5),
      podium10: t.reduce((s, x) => s + x.plekken.filter(p => p > 0 && p <= 10).length, 0),
      verlies: t.reduce((s, x) => s - Math.log(Math.max(x.kans, .0005)), 0) / n };
  }
  return { STANDAARD, DOEL, LIJKT, voorspel, terugtest, tijdens, stand, rapport, rollen, analyse, groep, vorm, sleutel, uitgereden };
})();
if (typeof module !== "undefined") module.exports = Model;
