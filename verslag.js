// Schrijft van een analyse (Model.analyse) een verslag in gewone zinnen. Alleen wat uit de gegevens blijkt.
const Verslag = (() => {
  const tijd = s => s >= 3600 ? Math.floor(s / 3600) + " uur en " + Math.round(s % 3600 / 60) + " minuten" : s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : s + (s === 1 ? " seconde" : " seconden");
  const en = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " en " + l[l.length - 1];
  const pct = x => x < .01 ? "minder dan 1%" : Math.round(x * 100) + "%", hoofd = s => s.replace("één", "Eén").replace(/^./, c => c.toUpperCase());
  const TEL = ["nul", "één", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien"], tel = n => TEL[n] || String(n), jaar = u => u.datum.slice(0, 4);
  const DAG = s => new Date(s + "T12:00").toLocaleDateString("nl-NL", { day: "numeric", month: "long" }), dagen = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const WAAR = { sprint: "vlak terrein", kassei: "kasseien", heuvel: "heuvels", klim: "de bergen", tijdrit: "tijdritten" }, KLAS = /^(punten|berg|jongeren)$/;
  const isRonde = u => !u.etappe && !!u.start && u.start !== u.datum, niv = (data, u) => u.niveau || data.koersen[u.koers].niveau, soort = (data, u) => data.koersen[u.koers].type && !u.etappe ? u.type || data.koersen[u.koers].type : u.type;
  const veld = u => u.starters || u.podium, naam = (data, u) => data.koersen[u.koers].naam;
  const zelfde = (data, u) => data.uitslagen.filter(v => v.koers === u.koers && !v.etappe && niv(data, v) === niv(data, u));
  const etappes = (data, u) => isRonde(u) ? data.uitslagen.filter(v => v.koers === u.koers && v.etappe && /^etappe/.test(v.niveau || "etappe") && v.type !== "ploegentijdrit" && v.datum >= u.start && v.datum <= u.datum).sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.etappe - b.etappe) : [];
  // Plek van een renster: nummer, "uit" (niet gefinisht), "ver" (niet bij de eerste twintig, meer weten we niet) of "" (niet gestart)
  function plek(u, r) { const i = veld(u).indexOf(r), f = Model.uitgereden(u); return i < 0 ? "" : f ? (i < f ? i + 1 : "uit") : i < 20 || !u.bron ? i + 1 : "ver"; }
  const werd = p => p === "uit" ? "staat niet in de einduitslag" : p === "ver" ? "eindigde buiten de eerste twintig" : p ? `werd ${p}e` : "stond niet in de uitslag";
  // Lopen de tijden netjes op? Zo niet, dan zeggen we er niets over.
  const netjes = (u, n = 20) => u.tijden && u.tijden.some(t => t > 0) && u.tijden.slice(0, n).every((t, i, a) => !i || t >= a[i - 1]) ? u.tijden : null;

  // Eén of twee zinnen: wie won en hoe
  function verloop(data, u) {
    const w = u.podium[0], t = netjes(u), g = Model.groep(u), gat = t && t.length > 1 ? t[1] : 0, type = soort(data, u);
    if (isRonde(u) || type === "tijdrit") return w + (isRonde(u) ? " won het eindklassement" : " won de tijdrit") + (gat ? " met " + tijd(gat) + " voorsprong op " + u.podium[1] : "") + ".";
    if (!t || !g) return `${w} won, voor ${en(u.podium.slice(1, 3))}.`;
    if (g === 1) return `${w} kwam alleen aan, ${tijd(gat)} voor ${u.podium[1]}.`;
    if (g === 2) return `${w} won de sprint met twee van ${u.podium[1]}, met ${u.podium[2]} als derde${t[2] ? " op " + tijd(t[2]) : ""}.`;
    return `${w} won ${g >= 20 ? "de massasprint" : "uit een groep van " + g + " rensters die samen aankwamen"}, voor ${en(u.podium.slice(1, 3))}.`;
  }
  function verwacht(a, u) {
    const w = u.podium[0], e = a.verwacht.get(w), top = [...a.kans.keys()][0], k = a.kans.get(w);
    return e === 1 ? `Ze was vooraf ook onze topfavoriet, met ${pct(k)} kans.` : (e && e <= 10 ? `Ze stond vooraf bij ons op plek ${e}, met ${pct(k || 0)} kans.` : `Een verrassing: ${e ? "vooraf stond ze bij ons pas op plek " + e : "ons model had haar niet in beeld"}.`)
      + (top && (plek(u, top) || u.starters) ? ` Topfavoriet ${top} ${werd(plek(u, top))}.` : "");
  }
  const maak = (data, u) => ({ verloop: verloop(data, u), verwacht: verwacht(Model.analyse(data, u), u) });

  // Wie kwam wanneer binnen? Rensters met hooguit twee seconden ertussen horen bij elkaar.
  function groepen(u) {
    const t = netjes(u); if (!t) return [];
    const g = []; t.slice(0, 20).forEach((s, i) => { const l = g[g.length - 1]; if (l && s - l.eind <= 2) { l.n.push(u.podium[i] || veld(u)[i]); l.eind = s; } else g.push({ op: s, eind: s, n: [veld(u)[i]] }); });
    return g;
  }
  // Wie reed aan de leiding na elke etappe? Alleen als onze telling op de echte eindwinnares uitkomt.
  function leidsters(data, u, E) {
    const nr = E.map(v => v.etappe), heel = E.length && nr.every((n, i) => n === i + (nr[0] === 0 ? 0 : 1)) && E.every(v => v.tijden && v.tijden.length > 20); if (!heel) return null;
    const l = E.map(v => { const s = Model.stand(data, u.koers, u.start, v.datum + "z"), x = [...s.achter].sort((a, b) => a[1] - b[1])[0]; return x && x[0]; });
    return l[l.length - 1] === u.podium[0] && l.every(Boolean) ? l : null;
  }

  // Het hele verslag. kern = samenvatting, delen = [{ kop, zinnen, punten }]
  function lang(data, u) {
    const a = Model.analyse(data, u), w = u.podium[0], j = jaar(u), n = niv(data, u), type = soort(data, u), ronde = isRonde(u), E = etappes(data, u), t = netjes(u), fin = Model.uitgereden(u), starters = u.starters ? u.starters.length : 0;
    const delen = [], deel = (kop, zinnen, punten) => { zinnen = (zinnen || []).filter(Boolean); punten = (punten || []).filter(Boolean); if (zinnen.length || punten.length) delen.push({ kop, zinnen, punten }); };
    const ploeg = r => data.ploeg(r, j) || "", leeftijd = r => { const g = data.geboren.get(r); return g ? j - g : 0; }, landen = n === "top";
    const edities = zelfde(data, u), eerder = edities.filter(v => v.datum < u.datum), vorige = eerder[eerder.length - 1], eerste = edities.length ? jaar(edities[0]) : j;
    const groot = v => /^(wwt|etappe|pro|top)$/.test(niv(data, v)) && v.datum <= u.datum && jaar(v) === j, zeges = data.uitslagen.filter(v => groot(v) && v.podium[0] === w).length;
    const hier = eerder.filter(v => v.podium[0] === w), raak = u.podium.slice(0, 10).filter(r => a.verwacht.get(r) <= 10).length;
    const s = [...a.score].filter(([r]) => r !== w), nr = r => plek(u, r);
    const op = s.filter(([r, x]) => x > .5 && nr(r) <= 20).sort((p, q) => q[1] - p[1]).slice(0, 4).map(x => x[0]), neer = s.filter(([r, x]) => x < -.7 && a.verwacht.get(r) <= 10).sort((p, q) => a.verwacht.get(p[0]) - a.verwacht.get(q[0])).slice(0, 4).map(x => x[0]), weg = a.uitval.filter(r => a.verwacht.get(r) <= 10);

    // Samenvatting
    const kern = [verloop(data, u), verwacht(a, u)], G = groepen(u);
    const L = leidsters(data, u, E);
    if (L) { const v = L.length - [...L].reverse().findIndex(x => x !== w); kern.push(L.every(x => x === w) ? "Ze stond van de eerste tot de laatste etappe bovenaan." : v === E.length - 1 ? "Pas in de laatste etappe nam ze de leiding over." : `Vanaf etappe ${E[v].etappe} stond ze bovenaan.`); }
    kern.push(zeges > 1 ? `Het was haar ${zeges}e grote zege van ${j}, etappes meegeteld.` : `Het was haar eerste grote zege van ${j}.`);
    if (a.verwacht.size && u.podium.length >= 10) kern.push(raak ? `${hoofd(tel(raak))} van de eerste tien ${raak === 1 ? "stond" : "stonden"} ook vooraf in onze top 10.` : "Niemand uit de eerste tien stond vooraf in onze top 10.");

    // Verloop van de koers
    if (!ronde && type !== "tijdrit" && G.length > 1) {
      const z = []; G.slice(1, 5).forEach((g, i) => z.push(`Op ${tijd(g.op)}: ${g.n.length > 4 ? `een groep van ${G.indexOf(g) === G.length - 1 && g.n.length + G.slice(0, -1).reduce((x, y) => x + y.n.length, 0) === 20 ? "minstens " : ""}${g.n.length} rensters, met ${g.n[0]} voorop` : en(g.n)}.`));
      const laatst = t[Math.min(19, t.length - 1)];
      deel("Zo viel het uiteen", [`${G[0].n.length > 1 ? `Vooraan bleven ${tel(G[0].n.length)} rensters over` : ""}${G[0].n.length > 1 ? "." : ""}`, t.length >= 20 ? laatst > 240 ? `De nummer twintig kwam pas na ${tijd(laatst)} binnen. Het was dus een koers waarin het veld helemaal uit elkaar viel.` : laatst > 60 ? `De nummer twintig volgde op ${tijd(laatst)}.` : `De eerste twintig kwamen binnen ${tijd(laatst)} van elkaar binnen. Het bleef dus dicht bij elkaar.` : ""], z);
    } else if (!ronde && type !== "tijdrit" && G.length === 1) deel("Zo viel het uiteen", ["De eerste twintig kwamen in dezelfde groep aan. Niemand kreeg een gat."]);
    if (type === "tijdrit" && !ronde && t) deel("De verschillen", [`Tussen de nummers 1 en 3 zat ${tijd(t[2])}${t.length > 9 ? `, tussen de nummers 1 en 10 ${tijd(t[9])}` : ""}.`]);
    if (ronde) {
      const z = [], tw = u.podium[1]; let b = null, los = 0;
      for (const v of E) { const x = v.tijden && v.starters.indexOf(w), y = v.tijden && v.starters.indexOf(tw); if (!v.tijden || x < 0 || y < 0 || x >= v.tijden.length || y >= v.tijden.length) { los++; continue; } const d = v.tijden[y] - v.tijden[x]; if (!b || d > b.d) b = { v, d }; }
      if (b && b.d > 0) z.push(`Het grootste verschil met nummer twee ${tw} maakte ${w} in etappe ${b.v.etappe}: ${tijd(b.d)}.${los ? " Niet van elke etappe zijn de tijden bekend." : ""}`);
      if (t && t[1]) z.push(t[1] <= 20 ? `Het eindverschil was klein: ${tijd(t[1])}.` : "", t[9] ? `De nummer tien eindigde op ${tijd(t[9])}.` : "");
      const W = {}; E.forEach(v => (W[v.podium[0]] = W[v.podium[0]] || []).push(v.etappe));
      const m = Object.entries(W).sort((x, y) => y[1].length - x[1].length);
      if (m.length) z.push(m[0][1].length > 1 ? (m[1] && m[1][1].length === m[0][1].length ? `${en(m.filter(x => x[1].length === m[0][1].length).map(x => x[0]))} wonnen elk ${tel(m[0][1].length)} etappes, meer dan de rest.` : `${m[0][0]} won de meeste etappes: ${tel(m[0][1].length)} (${en(m[0][1].map(String))}).`) : `De ${tel(E.length)} etappes hadden allemaal een andere winnares.`);
      if (!m[0] || m[0][0] !== w || m[0][1].length === 1) z.push(W[w] ? `Zelf won ${w} ${W[w].length === 1 ? "etappe " + W[w][0] : tel(W[w].length) + " etappes"}.` : E.length ? `${w} won zelf geen etappe.` : "");
      deel("Zo werd de ronde beslist", z);
      const k = [["punten", "Puntenklassement"], ["berg", "Bergklassement"], ["jongeren", "Jongerenklassement"]].map(([q, l]) => { const v = data.uitslagen.find(v => v.niveau === q && v.koers === u.koers && v.datum === u.datum); return v ? `${l}: ${v.podium[0]}, voor ${en(v.podium.slice(1, 3))}.` : ""; });
      deel("De andere klassementen", [], k);
    }

    // Winnares
    const vroeger = eerder.slice(-4).reverse().map(v => [v, plek(v, w)]).filter(x => x[1]);
    deel("De winnares", [
      ploeg(w) && !landen ? `${w} reed in ${j} voor ${ploeg(w)}${leeftijd(w) ? ` en werd dat jaar ${leeftijd(w)}` : ""}.` : leeftijd(w) ? `${w} werd in ${j} ${leeftijd(w)}.` : "",
      hier.length ? `Ze won deze koers al eerder, in ${en(hier.map(jaar))}.` : eerder.length ? `In onze gegevens, die voor deze koers vanaf ${eerste} lopen, had ze hier nog niet gewonnen.` : "",
      vroeger.length && vroeger.some(x => x[0].podium[0] !== w) ? `Haar eerdere plaatsen hier: ${en(vroeger.map(([v, p]) => `${jaar(v)} ${p === "uit" ? "niet gefinisht" : p === "ver" ? "buiten de top 20" : p + "e"}`))}.` : ""]);

    // Tegenover de verwachting
    const wie = r => { const l = ploeg(r), p = nr(r), e = a.verwacht.get(r); return `${r}${l && !landen ? ` (${l})` : ""}: ${p === "uit" ? "niet gefinisht" : p === "ver" ? "buiten de eerste twintig" : p + "e"}, verwacht ${e}e.`; };
    const nieuw = u.podium.slice(0, 10).filter(r => r !== w && !a.verwacht.has(r));
    deel("Beter dan verwacht", [nieuw.length ? `${en(nieuw)} ${nieuw.length > 1 ? "stonden" : "stond"} helemaal niet in onze voorspelling en ${nieuw.length > 1 ? "eindigden" : "eindigde"} toch bij de eerste tien.` : ""], op.map(wie));
    deel("Minder dan verwacht", [], neer.map(wie));
    // Uitval
    if (fin && starters >= fin) {
      const x = starters - fin, deelU = v => { const f = Model.uitgereden(v); return f && v.starters.length >= f ? 1 - f / v.starters.length : null; }, oud = eerder.map(deelU).filter(q => q !== null), gem = oud.length ? oud.reduce((p, q) => p + q, 0) / oud.length : null, nu = x / starters;
      deel("Uitvallers", [x ? `Van de ${starters} starters haalden er ${fin} ${ronde ? "het einde" : "de finish"}. ${Math.round(nu * 100)}% viel dus uit${gem === null || oud.length < 2 ? "" : `. ${nu > gem + .07 ? "Dat is meer dan anders: " : nu < gem - .07 ? "Dat is minder dan anders: " : "Dat is ongeveer normaal: "}in ${oud.length} eerdere edities was het gemiddeld ${Math.round(gem * 100)}%`}.` : `Alle ${starters} starters haalden ${ronde ? "het einde" : "de finish"}.`,
        weg.length ? `Van onze favorieten ${weg.length > 1 ? "vielen" : "viel"} ${en(weg)} uit. Dat telt niet als slechte vorm, want vaak is het pech, ziekte of een val.` : ""]);
    }
    // Ploegen
    if (!landen && u.podium.length >= 10) {
      const P = {}; u.podium.slice(0, 20).forEach((r, i) => { const p = ploeg(r); if (p) (P[p] = P[p] || []).push([r, i + 1]); });
      const b = Object.entries(P).sort((x, y) => y[1].length - x[1].length || x[1][0][1] - y[1][0][1]), m = b.filter(x => x[1].length > 2).slice(0, 3), mk = (P[ploeg(w)] || []).filter(x => x[0] !== w);
      deel("Ploegen", [m.length ? "" : "Geen ploeg had meer dan twee rensters bij de eerste twintig.", mk.length ? `De beste ploeggenote van ${w} was ${mk[0][0]}, op plek ${mk[0][1]}.` : ploeg(w) ? `${w} was de enige van haar ploeg bij de eerste twintig.` : ""], m.map(([p, l]) => `${p}: ${tel(l.length)} bij de eerste twintig, ${en(l.map(x => `${x[0]} (${x[1]}e)`))}.`));
    }
    // Jong talent
    const jong = u.podium.slice(0, 20).filter(r => leeftijd(r) && leeftijd(r) <= 22).slice(0, 3);
    if (jong.length && data.geboren) deel("Jong talent", [`Rensters van 22 of jonger bij de eerste twintig: ${en(jong.map(r => `${r} (${leeftijd(r)} jaar, ${nr(r)}e)`))}.`]);
    // Vergeleken met vorige keer
    if (vorige) {
      const v0 = vorige.podium[0], p0 = plek(u, v0), terug = u.podium.slice(0, 3).filter(r => vorige.podium.slice(0, 3).includes(r));
      deel(`Vergeleken met ${jaar(vorige)}`, [verloop(data, vorige), v0 === w ? "Nu won ze dus opnieuw." : p0 ? `Nu ${p0 === "uit" ? `haalde ${v0} ${ronde ? "het einde" : "de finish"} niet` : p0 === "ver" ? `eindigde ${v0} buiten de eerste twintig` : `werd ${v0} ${p0}e`}.` : `${v0} was er nu niet bij.`, terug.filter(r => r !== v0 || r !== w).length ? `${en(terug)} ${terug.length > 1 ? "stonden" : "stond"} beide keren op het podium.` : ""]);
    }
    // Wat betekent dit verder?
    if (/^(wwt|pro|top)$/.test(n)) {
      const best = [...a.score].filter(x => x[1] > .3).sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0]), slecht = neer.slice(0, 3), z = [];
      if (best.length) z.push(`${en(best)} ${best.length > 1 ? "krijgen" : "krijgt"} hierdoor de weken erna meer kans, vooral op ${WAAR[type] || "vergelijkbaar terrein"}.`.replace("op heuvels", "in heuvelkoersen").replace("op de bergen", "in de bergen").replace("op tijdritten", "in tijdritten"));
      if (slecht.length) z.push(`${en(slecht)} ${slecht.length > 1 ? "zakken" : "zakt"} juist wat.`);
      const na = data.uitslagen.filter(v => v.datum > u.datum && v.niveau === "wwt" && v.type === type && dagen(u.datum, v.datum) <= 60)[0];
      if (na) { const B = best.map(r => [r, plek(na, r)]).filter(x => x[1]).slice(0, 3); z.push(`De volgende WorldTour-koers op zulk terrein was ${naam(data, na)}, op ${DAG(na.datum)}. ${B.length ? `Hoe het daar ging: ${en(B.map(([r, p]) => `${r} ${p === "uit" ? "finishte niet" : p === "ver" ? "eindigde buiten de eerste twintig" : "werd " + p + "e"}`))}.` : "Zij stonden daar niet aan de start."}`); }
      else { const k = data.kalender.find(k => k.start > u.datum && (data.koersen[k.koers] || {}).type === type && dagen(u.datum, k.start) <= 120); if (k) z.push(`De volgende WorldTour-koers op zulk terrein is ${data.koersen[k.koers].naam}, op ${DAG(k.start)}.`); }
      deel("Wat betekent dit voor volgende koersen?", z);
    }

    return { kern: kern.slice(1).join(" "), delen,
      top10: u.podium.slice(0, 10).map((r, i) => ({ r, ploeg: landen ? "" : ploeg(r), plek: i + 1, op: t && t.length > i ? (i && t[i] ? "+" + (t[i] < 60 ? "0:" + String(t[i]).padStart(2, "0") : tijd(t[i])) : i ? "z.t." : "") : "", verwacht: a.verwacht.get(r) || 0 })),
      favorieten: u.podium.length < 10 ? [] : [...a.kans].slice(0, 5).map(([r, k], i) => ({ r, kans: pct(k), plek: i + 1, uitslag: nr(r) === "uit" ? "uitgevallen" : nr(r) === "ver" ? "buiten top 20" : nr(r) ? nr(r) + "e" : "onbekend", raak: nr(r) > 0 && nr(r) <= 3 })),
      etappes: E.map((v, i) => { const l = L; return { nr: v.etappe, datum: v.datum, type: v.type, tekst: [verloop(data, v), v.niveau === "etappe2" ? "" : verwacht(Model.analyse(data, v), v), l ? i && l[i] === l[i - 1] ? `${l[i]} bleef aan de leiding.` : i ? `${l[i]} nam de leiding over van ${l[i - 1]}.` : `${l[i]} kreeg de leiding.` : ""].filter(Boolean).join(" ") }; }), leiding: !!L };
  }
  return { maak, lang };
})();
