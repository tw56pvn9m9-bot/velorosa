// Schrijft van een analyse (Model.analyse) een verslag in gewone zinnen. Alleen wat uit de gegevens blijkt.
const Verslag = (() => {
  const tijd = s => s >= 3600 ? Math.floor(s / 3600) + " hours and " + Math.round(s % 3600 / 60) + " minutes" : s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : s + (s === 1 ? " second" : " seconds");
  const en = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l[l.length - 1];
  const pct = x => x < .01 ? "less than 1%" : Math.round(x * 100) + "%", hoofd = s => s.replace(/^./, c => c.toUpperCase());
  const TEL = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], tel = n => TEL[n] || String(n), jaar = u => u.datum.slice(0, 4);
  const DAG = s => new Date(s + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" }), dagen = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const WAAR = { sprint: "on flat terrain", kassei: "on cobbles", heuvel: "in hilly races", klim: "in the mountains", tijdrit: "in time trials" }, KLAS = /^(punten|berg|jongeren)$/;
  const isRonde = u => !u.etappe && !!u.start && u.start !== u.datum, niv = (data, u) => u.niveau || data.koersen[u.koers].niveau, soort = (data, u) => data.koersen[u.koers].type && !u.etappe ? u.type || data.koersen[u.koers].type : u.type;
  const veld = u => u.starters || u.podium, naam = (data, u) => data.koersen[u.koers].naam;
  const zelfde = (data, u) => data.uitslagen.filter(v => v.koers === u.koers && !v.etappe && niv(data, v) === niv(data, u));
  const etappes = (data, u) => isRonde(u) ? data.uitslagen.filter(v => v.koers === u.koers && v.etappe && /^etappe/.test(v.niveau || "etappe") && v.type !== "ploegentijdrit" && v.datum >= u.start && v.datum <= u.datum).sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.etappe - b.etappe) : [];
  // Plek van een renster: nummer, "uit" (niet gefinisht), "ver" (niet bij de eerste twintig, meer weten we niet) of "" (niet gestart)
  function plek(u, r) { const i = veld(u).indexOf(r), f = Model.uitgereden(u); return i < 0 ? "" : f ? (i < f ? i + 1 : "uit") : i < 20 || !u.bron ? i + 1 : "ver"; }
  const werd = p => p === "uit" ? "is not in the final result" : p === "ver" ? "finished outside the top twenty" : p ? `came ${ORD(p)}` : "was not in the result";
  // Lopen de tijden netjes op? Zo niet, dan zeggen we er niets over.
  const netjes = (u, n = 20) => u.tijden && u.tijden.some(t => t > 0) && u.tijden.slice(0, n).every((t, i, a) => !i || t >= a[i - 1]) ? u.tijden : null;

  // Eén of twee zinnen: wie won en hoe
  function verloop(data, u) {
    const w = u.podium[0], t = netjes(u), g = Model.groep(u), gat = t && t.length > 1 ? t[1] : 0, type = soort(data, u);
    if (isRonde(u) || type === "tijdrit") return w + (isRonde(u) ? " won overall" : " won the time trial") + (gat ? ", " + tijd(gat) + " ahead of " + u.podium[1] : "") + ".";
    if (!t || !g) return `${w} won, ahead of ${en(u.podium.slice(1, 3))}.`;
    if (g === 1) return `${w} finished alone, ${tijd(gat)} ahead of ${u.podium[1]}.`;
    if (g === 2) return `${w} beat ${u.podium[1]} in a two-up sprint, with ${u.podium[2]} third${t[2] ? " at " + tijd(t[2]) : ""}.`;
    return `${w} won ${g >= 20 ? "the bunch sprint" : "from a group of " + g + " riders who finished together"}, ahead of ${en(u.podium.slice(1, 3))}.`;
  }
  function verwacht(a, u) {
    const w = u.podium[0], e = a.verwacht.get(w), top = [...a.kans.keys()][0], k = a.kans.get(w);
    return e === 1 ? `She was our top favourite too, with a ${pct(k)} chance.` : (e && e <= 10 ? `We had her in ${ORD(e)} place beforehand, with a ${pct(k || 0)} chance.` : `A surprise: ${e ? "we only had her in " + ORD(e) + " place beforehand" : "our model had not seen her coming"}.`)
      + (top && (plek(u, top) || u.starters) ? ` Top favourite ${top} ${werd(plek(u, top))}.` : "");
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
    if (L) { const v = L.length - [...L].reverse().findIndex(x => x !== w); kern.push(L.every(x => x === w) ? "She led from the first stage to the last." : v === E.length - 1 ? "She only took the lead on the last stage." : `She led from stage ${E[v].etappe} onwards.`); }
    kern.push(zeges > 1 ? `It was her ${ORD(zeges)} big win of ${j}, including stages.` : `It was her first big win of ${j}.`);
    if (a.verwacht.size && u.podium.length >= 10) kern.push(raak ? `${hoofd(tel(raak))} of the top ten ${raak === 1 ? "was" : "were"} in our top 10 beforehand too.` : "Nobody in the top ten was in our top 10 beforehand.");

    // Verloop van de koers
    if (!ronde && type !== "tijdrit" && G.length > 1) {
      const z = []; G.slice(1, 5).forEach((g, i) => z.push(`At ${tijd(g.op)}: ${g.n.length > 4 ? `a group of ${G.indexOf(g) === G.length - 1 && g.n.length + G.slice(0, -1).reduce((x, y) => x + y.n.length, 0) === 20 ? "at least " : ""}${g.n.length} riders, led by ${g.n[0]}` : en(g.n)}.`));
      const laatst = t[Math.min(19, t.length - 1)];
      deel("How the field split", [`${G[0].n.length > 1 ? `${hoofd(tel(G[0].n.length))} riders were left at the front` : ""}${G[0].n.length > 1 ? "." : ""}`, t.length >= 20 ? laatst > 240 ? `Twentieth place was ${tijd(laatst)} behind, so the field fell apart completely.` : laatst > 60 ? `Twentieth place was ${tijd(laatst)} behind.` : `The top twenty finished within ${tijd(laatst)} of each other, so it stayed close.` : ""], z);
    } else if (!ronde && type !== "tijdrit" && G.length === 1) deel("How the field split", ["The top twenty finished in the same group. Nobody got a gap."]);
    if (type === "tijdrit" && !ronde && t) deel("The gaps", [`There was ${tijd(t[2])} between first and third${t.length > 9 ? `, and ${tijd(t[9])} between first and tenth` : ""}.`]);
    if (ronde) {
      const z = [], tw = u.podium[1]; let b = null, los = 0;
      for (const v of E) { const x = v.tijden && v.starters.indexOf(w), y = v.tijden && v.starters.indexOf(tw); if (!v.tijden || x < 0 || y < 0 || x >= v.tijden.length || y >= v.tijden.length) { los++; continue; } const d = v.tijden[y] - v.tijden[x]; if (!b || d > b.d) b = { v, d }; }
      if (b && b.d > 0) z.push(`${w} gained the most time on runner-up ${tw} on stage ${b.v.etappe}: ${tijd(b.d)}.${los ? " We do not have the times of every stage." : ""}`);
      if (t && t[1]) z.push(t[1] <= 20 ? `The final gap was small: ${tijd(t[1])}.` : "", t[9] ? `Tenth place was ${tijd(t[9])} behind.` : "");
      const W = {}; E.forEach(v => (W[v.podium[0]] = W[v.podium[0]] || []).push(v.etappe));
      const m = Object.entries(W).sort((x, y) => y[1].length - x[1].length);
      if (m.length) z.push(m[0][1].length > 1 ? (m[1] && m[1][1].length === m[0][1].length ? `${en(m.filter(x => x[1].length === m[0][1].length).map(x => x[0]))} won ${tel(m[0][1].length)} stages each, more than anyone else.` : `${m[0][0]} won the most stages: ${tel(m[0][1].length)} (${en(m[0][1].map(String))}).`) : `The ${tel(E.length)} stages all had a different winner.`);
      if (!m[0] || m[0][0] !== w || m[0][1].length === 1) z.push(W[w] ? `${w} won ${W[w].length === 1 ? "stage " + W[w][0] : tel(W[w].length) + " stages"}.` : E.length ? `${w} did not win a stage.` : "");
      deel("How the race was decided", z);
      const k = [["punten", "Points classification"], ["berg", "Mountains classification"], ["jongeren", "Youth classification"]].map(([q, l]) => { const v = data.uitslagen.find(v => v.niveau === q && v.koers === u.koers && v.datum === u.datum); return v ? `${l}: ${v.podium[0]}, ahead of ${en(v.podium.slice(1, 3))}.` : ""; });
      deel("The other classifications", [], k);
    }

    // Winnares
    const vroeger = eerder.slice(-4).reverse().map(v => [v, plek(v, w)]).filter(x => x[1]);
    deel("The winner", [
      ploeg(w) && !landen ? `${w} rode for ${ploeg(w)} in ${j}${leeftijd(w) ? ` and turned ${leeftijd(w)} that year` : ""}.` : leeftijd(w) ? `${w} turned ${leeftijd(w)} in ${j}.` : "",
      hier.length ? `She had won this race before, in ${en(hier.map(jaar))}.` : eerder.length ? `In our data, which starts in ${eerste} for this race, she had not won here before.` : "",
      vroeger.length && vroeger.some(x => x[0].podium[0] !== w) ? `Her previous places here: ${en(vroeger.map(([v, p]) => `${jaar(v)} ${p === "uit" ? "did not finish" : p === "ver" ? "outside the top 20" : ORD(p)}`))}.` : ""]);

    // Tegenover de verwachting
    const wie = r => { const l = ploeg(r), p = nr(r), e = a.verwacht.get(r); return `${r}${l && !landen ? ` (${l})` : ""}: ${p === "uit" ? "did not finish" : p === "ver" ? "outside the top twenty" : ORD(p)}, expected ${ORD(e)}.`; };
    const nieuw = u.podium.slice(0, 10).filter(r => r !== w && !a.verwacht.has(r));
    deel("Better than expected", [nieuw.length ? `${en(nieuw)} ${nieuw.length > 1 ? "were" : "was"} not in our prediction at all, yet finished in the top ten.` : ""], op.map(wie));
    deel("Worse than expected", [], neer.map(wie));
    // Uitval
    if (fin && starters >= fin) {
      const x = starters - fin, deelU = v => { const f = Model.uitgereden(v); return f && v.starters.length >= f ? 1 - f / v.starters.length : null; }, oud = eerder.map(deelU).filter(q => q !== null), gem = oud.length ? oud.reduce((p, q) => p + q, 0) / oud.length : null, nu = x / starters;
      deel("Did not finish", [x ? `${fin} of the ${starters} starters reached ${ronde ? "the end" : "the finish"}, so ${Math.round(nu * 100)}% did not${gem === null || oud.length < 2 ? "" : `. ${nu > gem + .07 ? "That is more than usual: " : nu < gem - .07 ? "That is less than usual: " : "That is about normal: "}the average of ${oud.length} previous editions was ${Math.round(gem * 100)}%`}.` : `All ${starters} starters reached ${ronde ? "the end" : "the finish"}.`,
        weg.length ? `Of our favourites, ${en(weg)} did not finish. That does not count as bad form, because it is often bad luck, illness or a crash.` : ""]);
    }
    // Ploegen
    if (!landen && u.podium.length >= 10) {
      const P = {}; u.podium.slice(0, 20).forEach((r, i) => { const p = ploeg(r); if (p) (P[p] = P[p] || []).push([r, i + 1]); });
      const b = Object.entries(P).sort((x, y) => y[1].length - x[1].length || x[1][0][1] - y[1][0][1]), m = b.filter(x => x[1].length > 2).slice(0, 3), mk = (P[ploeg(w)] || []).filter(x => x[0] !== w);
      deel("Teams", [m.length ? "" : "No team had more than two riders in the top twenty.", mk.length ? `The best teammate of ${w} was ${mk[0][0]}, in ${ORD(mk[0][1])} place.` : ploeg(w) ? `${w} was the only rider of her team in the top twenty.` : ""], m.map(([p, l]) => `${p}: ${tel(l.length)} in the top twenty, ${en(l.map(x => `${x[0]} (${ORD(x[1])})`))}.`));
    }
    // Jong talent
    const jong = u.podium.slice(0, 20).filter(r => leeftijd(r) && leeftijd(r) <= 22).slice(0, 3);
    if (jong.length && data.geboren) deel("Young talent", [`Riders aged 22 or under in the top twenty: ${en(jong.map(r => `${r} (age ${leeftijd(r)}, ${ORD(nr(r))})`))}.`]);
    // Vergeleken met vorige keer
    if (vorige) {
      const v0 = vorige.podium[0], p0 = plek(u, v0), terug = u.podium.slice(0, 3).filter(r => vorige.podium.slice(0, 3).includes(r));
      deel(`Compared with ${jaar(vorige)}`, [verloop(data, vorige), v0 === w ? "So this time she won again." : p0 ? `This time ${v0} ${p0 === "uit" ? `did not reach ${ronde ? "the end" : "the finish"}` : p0 === "ver" ? "finished outside the top twenty" : `came ${ORD(p0)}`}.` : `${v0} was not there this time.`, terug.filter(r => r !== v0 || r !== w).length ? `${en(terug)} ${terug.length > 1 ? "were" : "was"} on the podium both times.` : ""]);
    }
    // Wat betekent dit verder?
    if (/^(wwt|pro|top)$/.test(n)) {
      const best = [...a.score].filter(x => x[1] > .3).sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0]), slecht = neer.slice(0, 3), z = [];
      if (best.length) z.push(`${en(best)} ${best.length > 1 ? "get" : "gets"} a better chance in the following weeks because of this, especially ${WAAR[type] || "on similar terrain"}.`);
      if (slecht.length) z.push(`${en(slecht)} ${slecht.length > 1 ? "drop" : "drops"} a little.`);
      const na = data.uitslagen.filter(v => v.datum > u.datum && v.niveau === "wwt" && v.type === type && dagen(u.datum, v.datum) <= 60)[0];
      if (na) { const B = best.map(r => [r, plek(na, r)]).filter(x => x[1]).slice(0, 3); z.push(`The next WorldTour race on this kind of terrain was ${naam(data, na)}, on ${DAG(na.datum)}. ${B.length ? `How it went there: ${en(B.map(([r, p]) => `${r} ${p === "uit" ? "did not finish" : p === "ver" ? "finished outside the top twenty" : "came " + ORD(p)}`))}.` : "They did not start there."}`); }
      else { const k = data.kalender.find(k => k.start > u.datum && (data.koersen[k.koers] || {}).type === type && dagen(u.datum, k.start) <= 120); if (k) z.push(`The next WorldTour race on this kind of terrain is ${data.koersen[k.koers].naam}, on ${DAG(k.start)}.`); }
      deel("What does this mean for the next races?", z);
    }

    return { kern: kern.slice(1).join(" "), delen,
      top10: u.podium.slice(0, 10).map((r, i) => ({ r, ploeg: landen ? "" : ploeg(r), plek: i + 1, op: t && t.length > i ? (i && t[i] ? "+" + (t[i] < 60 ? "0:" + String(t[i]).padStart(2, "0") : tijd(t[i])) : i ? "s.t." : "") : "", verwacht: a.verwacht.get(r) || 0 })),
      favorieten: u.podium.length < 10 ? [] : [...a.kans].slice(0, 5).map(([r, k], i) => ({ r, kans: pct(k), plek: i + 1, uitslag: nr(r) === "uit" ? "did not finish" : nr(r) === "ver" ? "outside top 20" : nr(r) ? ORD(nr(r)) : "unknown", raak: nr(r) > 0 && nr(r) <= 3 })),
      etappes: E.map((v, i) => { const l = L; return { nr: v.etappe, datum: v.datum, type: v.type, tekst: [verloop(data, v), v.niveau === "etappe2" ? "" : verwacht(Model.analyse(data, v), v), l ? i && l[i] === l[i - 1] ? `${l[i]} kept the lead.` : i ? `${l[i]} took the lead from ${l[i - 1]}.` : `${l[i]} took the lead.` : ""].filter(Boolean).join(" ") }; }), leiding: !!L };
  }
  return { maak, lang };
})();
