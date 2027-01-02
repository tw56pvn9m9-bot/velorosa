// Het rekenmodel voor veldrijden, mountainbike, BMX racing en baan. Zelfde idee als model.js voor de weg:
// punten voor de eerste twintig, recent telt zwaarder, gedeeld door hoe vaak een renster startte, plus vorm.
// De instellingen zijn per discipline afgesteld op eerdere seizoenen (stel-disciplines-af.mjs). Het laatste seizoen diende alleen als test.
import { readFileSync } from 'node:fs';
export const PUNTEN = [10, 7, 5, 4, 3.4, 3, 2.6, 2.2, 1.9, 1.6, 1.4, 1.2, 1, .9, .8, .7, .6, .5, .4, .3], MAXDAGEN = 1500;
export const dagnr = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const BASIS = { halfwaarde: 180, zelfde: 2, scherpte: 2.2, basis: .5, verrassing: .05, kamp: .6, klein: .3, nk: .1, anders: .5, vorm: .3, vormtijd: 30, mee: 1 };
export const AFGESTELD = JSON.parse(readFileSync(new URL('./disciplines/model.json', import.meta.url), 'utf8'));
// Hoeveel zegt het ene onderdeel over het andere? Wat hier niet staat, telt niet mee. De waarde zelf wordt afgesteld ("anders").
const GROEP = { XCO: 'x', XCC: 'x', DHI: 'd', CX: 'c', BMX: 'b', SP: 's', KE: 's', KT: 's', IP: 'i', SH: 'e', PR: 'e', EL: 'e', OM: 'e', TS: 'ts', TP: 'tp', MA: 'ma' };
export const PLOEG = /^(TS|TP|MA)$/;
const EUROPA = new Set('ALB AND ARM AUT AZE BEL BIH BLR BUL CRO CYP CZE DEN ESP EST FIN FRA GBR GEO GER GRE HUN IRL ISL ISR ITA KOS LAT LIE LTU LUX MDA MKD MLT MNE MON NED NOR POL POR ROU RUS SLO SRB SMR SUI SVK SWE TUR UKR AIN'.split(' '));
export const klasGroep = w => /^(CDM|CDN)$/.test(w.klasse) ? 'cdm' : /^(CM|JO|CC)$/.test(w.klasse) ? 'kamp' : w.klasse === 'CN' ? 'cn' : 'klein';

// Zet de ruwe uitslagen om. reeks = herkent dezelfde wedstrijd in een ander jaar
export function laadDiscipline(soort, reeks, pad = new URL(`./disciplines/${soort}.json`, import.meta.url)) {
  const J = JSON.parse(readFileSync(pad, 'utf8'));
  const W = J.wedstrijden.map(w => ({ ...w, soort, dag: dagnr(w.datum), groep: klasGroep(w), g: GROEP[w.o], reeks: reeks(w), veld: [...w.top, ...w.af] }));
  return { soort, namen: J.namen, W, bewaard: new Map(), P: { ...BASIS, ...AFGESTELD[soort] } };
}
// Nummers bij de namen van een startlijst (disciplines/startlijsten.json). Landen horen erbij, voor de ploegonderdelen op de baan
export function opLijst(D, namen) {
  const S = new Set(namen), uit = [], L = new Set(); D.namen.forEach(([n, l], i) => { if (S.has(n)) { uit.push(i); L.add(l); } }); D.namen.forEach(([n], i) => { if (n.length === 3 && L.has(n)) uit.push(i); }); return uit;
}
// Kansen met de startlijst r. Geldt de lijst voor het hele toernooi ('*', de baan), dan weten we niet wie welk onderdeel rijdt: dan vallen alleen de afwezigen weg
export function metLijst(D, q, r, P) {
  const l = r && (r.O[q.o] || r.O['*']); if (!l) return null;
  const ids = opLijst(D, l); return voorspel(D, r.O[q.o] ? { ...q, alleen: ids } : { ...q, binnen: new Set(ids) }, P).alle;
}
// Vergelijkt een uitslag met wat we vooraf verwachtten: score > 0 is beter dan verwacht
export function analyse(D, w, P = D.P) {
  if (P === D.P && D.bewaard.has(w)) return D.bewaard.get(w);
  const { alle } = voorspel(D, { o: w.o, datum: w.datum, reeks: w.reeks, groep: w.groep, alleen: w.veld }, { ...P, vorm: 0 }), plek = new Map(alle.map((x, i) => [x.id, i + 1])), score = new Map();
  w.top.forEach((r, i) => { const e = plek.get(r); if (e && (e <= 25 || i < 20)) score.set(r, Math.max(-1.5, Math.min(1.5, Math.log((e + 3) / (i + 4))))); });
  const a = { plek, kans: new Map(alle.slice(0, 10).map(x => [x.id, x.win])), score }; if (P === D.P) D.bewaard.set(w, a); return a;
}
// q = { o, datum, reeks, groep, land, alleen, binnen }. alleen = startlijst (nummers). Zonder startlijst telt mee hoe vaak iemand de laatste tijd startte.
export function voorspel(D, q, P = D.P) {
  const d = dagnr(q.datum), g = GROEP[q.o], ploeg = PLOEG.test(q.o), S = new Map(), N = new Map(), V = new Map(), M = new Map(), lijst = new Set(q.alleen || []), waarom = new Map(); let mtot = 0, laatst = 0;
  for (const w of D.W) if (w.dag < d && w.g === g && w.dag > laatst) laatst = w.dag;
  const nu = Math.min(d, laatst + 120), mag = r => { const l = D.namen[r][1]; return q.binnen && !q.binnen.has(r) ? false : q.alleen ? true : q.groep === 'cn' ? l === q.land : q.ek ? EUROPA.has(l) : true; };
  for (const w of D.W) {
    const oud = nu - w.dag; if (w.dag >= d || oud > MAXDAGEN || w.g !== g) continue;
    const k = Math.max(oud, 0), W = .5 ** (k / P.halfwaarde) * (w.groep === 'kamp' ? P.kamp : w.groep === 'cdm' ? 1 : w.groep === 'cn' && q.groep !== 'cn' ? P.nk : P.klein) * (w.o === q.o ? 1 : P.anders) * (w.reeks === q.reeks && w.o === q.o ? P.zelfde : 1);
    w.top.forEach((r, i) => { if (i < 20) { const x = W * PUNTEN[i]; S.set(r, (S.get(r) || 0) + x); if (i < 10) { if (!waarom.has(r)) waarom.set(r, []); waarom.get(r).push([x, w, i + 1]); } } });
    for (const r of w.veld) { N.set(r, (N.get(r) || 0) + W); if (!q.alleen && k < 400) lijst.add(r); }
    if (!q.alleen && w.groep !== 'cn') { const m = .5 ** (k / 60) * (w.o === q.o ? 1 : .5); mtot += m; for (const r of w.veld) M.set(r, (M.get(r) || 0) + m); }
    if (P.vorm && k < 4 * P.vormtijd) { const m = .5 ** (k / P.vormtijd) * (w.groep === 'klein' ? .5 : 1) * (w.o === q.o ? 1 : P.anders); for (const [r, s] of analyse(D, w, P).score) { const v = V.get(r) || [0, 0]; v[0] += m * s; v[1] += m; V.set(r, v); } }
  }
  const ids = [...lijst].filter(mag), sc = ids.map(r => ((S.get(r) || 0) / ((N.get(r) || 0) + P.basis)) ** P.scherpte * (P.vorm && V.has(r) ? Math.exp(P.vorm * V.get(r)[0] / (V.get(r)[1] + 1)) : 1)
    * (q.alleen || ploeg || q.groep === 'cn' ? 1 : (((M.get(r) || 0) + .15) / (mtot + .3)) ** P.mee)), som = sc.reduce((a, b) => a + b, 0), n = ids.length;
  const alle = ids.map((id, i) => ({ id, naam: D.namen[id][0], win: (1 - P.verrassing) * (som ? sc[i] / som : 1 / n) + P.verrassing / n })).sort((a, b) => b.win - a.win || a.id - b.id);
  for (const x of alle.slice(0, 10)) x.waarom = (waarom.get(x.id) || []).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, w, p]) => ({ w, p }));
  return { alle };
}
export function terugtest(D, kies, P = D.P, startlijst = true) {
  const T = D.W.filter(kies).map(w => { const { alle } = voorspel(D, { o: w.o, datum: w.datum, reeks: w.reeks, groep: w.groep, ek: w.klasse === 'CC', land: w.land, alleen: startlijst ? w.veld : undefined }, P), p = w.top.slice(0, 3).map(r => alle.findIndex(x => x.id === r) + 1); return { w, p, k: p[0] ? alle[p[0] - 1].win : 0, n: alle.length }; });
  const n = T.length, tel = f => T.filter(f).length;
  return { n, eerste: tel(x => x.p[0] === 1), vijf: tel(x => x.p[0] && x.p[0] <= 5), podium: T.reduce((s, x) => s + x.p.filter(p => p && p <= 10).length, 0), verlies: T.reduce((s, x) => s - Math.log(Math.max(x.k, .0005)), 0) / n, gok: T.reduce((s, x) => s + 1 / x.w.veld.length, 0) };
}
