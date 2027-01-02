// Rekent per renster uit de top 100 (weg of veldrijden) de score aan het eind van elke maand uit, voor de profielen.
// Draai na maak-rang.mjs. Het resultaat, profieldata.json, staat niet in de repo: elke keer opnieuw gemaakt.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { laad, stand, delenVan, DELEN, GEWICHT } from './maak-rang.mjs';
import * as C from './crossranglijst.mjs';
import { laadDiscipline, PUNTEN } from './disciplinemodel.mjs';
import { reeks, slug } from './disciplinenamen.mjs';
const TOP = 100, r1 = x => Math.round(x * 10) / 10, { DATA, UCI } = laad(), B = JSON.parse(readFileSync('rangbasis.json', 'utf8'));
const RANG = Function(readFileSync('rangdata.js', 'utf8') + 'return RANG')(), nu = Math.max(...Object.keys(RANG.standen)), vandaag = process.env.VANDAAG || new Date().toISOString().slice(0, 10);
const D = laadDiscipline('cross', w => reeks('cross', w)), S = C.standen(D.W, vandaag), cn = r => D.namen[r.id][0];

// Voor wie? De top 100 van nu, en wie al een pagina heeft (dan blijft de link werken)
const weg = RANG.standen[nu].map(r => RANG.namen[r[0]]), veld = S[0].lijst.map(cn), oud = existsSync('rensters') ? new Set(readdirSync('rensters').map(f => f.replace('.html', ''))) : new Set();
const wie = [...new Set([...weg.slice(0, TOP), ...veld.slice(0, TOP), ...[...weg, ...veld].filter(n => oud.has(slug(n)))])].filter(n => n.length > 3), P = {}; for (const n of wie) P[n] = { reeks: {}, best: {} };
if (new Set(wie.map(slug)).size !== wie.length) throw Error('Twee rensters met hetzelfde adres');
const zet = (n, deel, j, m, s, plek) => { const a = P[n].reeks[deel] = P[n].reeks[deel] || {}; (a[j] = a[j] || Array(deel === 'cross' ? 7 : 13).fill(0))[m] = [r1(s), plek]; };

// Weg: maand 0 is de stand aan het eind van het vorige jaar, maand 12 (of de laatste) is de stand uit de ranglijst
const rijen = UCI.uitslagen.filter(u => GEWICHT[u[2]]).map(u => ({ u, m: delenVan(u, B, DATA) })), einde = (j, m) => new Date(Date.UTC(j, m, 0)).toISOString().slice(0, 10);
const neem = (L, j, m, ook) => DELEN.forEach((d, k) => { L.filter(x => x.s[k] >= 0).sort((a, b) => b.s[k] - a.s[k]).forEach((x, i) => { if (P[x.n]) { zet(x.n, d, j, m, x.s[k], i + 1); if (ook) zet(x.n, d, j + 1, 0, x.s[k], i + 1); } }); });
const tot = (j, m) => { const e = einde(j, m); return e > RANG.bijgewerkt ? RANG.bijgewerkt : e; };
for (let j = 2021; j <= nu; j++) {
  for (let m = 1; m <= 12 && (m === 1 || einde(j, m - 1) < RANG.bijgewerkt); m++) {
    const slot = m === 12 || tot(j, m) === RANG.bijgewerkt;
    neem(slot ? RANG.standen[j].map(r => ({ n: RANG.namen[r[0]], s: r.slice(1, 9) })) : stand(rijen, tot(j, m), '' + j, true).map(x => ({ n: UCI.namen[x.i], s: x.s })), j, m, m === 12 && j < nu);
  }
}
// Zwaarste uitslagen per onderdeel: [koers, datum, etappe, plek]
for (const { i, x } of stand(rijen, RANG.bijgewerkt, '' + nu, true)) { const p = P[UCI.namen[i]]; if (p) for (const d of DELEN) p.best[d] = x.best.filter(b => d === 'alg' || b[2][d]).sort((a, b) => b[0] * (b[2][d] || 1) - a[0] * (a[2][d] || 1) || (a[1][1] < b[1][1] ? 1 : -1)).slice(0, 3).map(([, u]) => [u[0], u[1], u[7] || 0, u[4].indexOf(i) + 1]); }

// Veldrijden: maand 0 is eind augustus, maand 6 (of de laatste) de stand uit de ranglijst
for (const x of S) {
  const punt = (m, L) => L.forEach((r, i) => P[cn(r)] && zet(cn(r), 'cross', x.s, m, r.s, i + 1)), lopend = x === S[0] && vandaag < `${x.s}-03-01`;
  for (let m = 0; m <= 6; m++) { const e = einde(x.s - 1, 8 + m); if (m === 6 || lopend && e >= x.eind) { punt(m, x.lijst); break; } punt(m, C.stand(D.W, e, x.s, true)); }
}
// Beste prestaties van dit jaar (weg) en dit seizoen (veld): { z: zeges, p: podiumplaatsen, e: met etappes, b: [[koers, datum, etappe, plek]] }
// Hier telt alleen hoe groot de koers was, niet hoe lang geleden. Het WK, de Spelen en lange rondes gaan voor
const jaar = (L) => { const q = L.filter(x => x.plek), pod = q.filter(x => x.plek <= 3), goed = q.filter(x => x.plek <= 10), s = (goed.length ? goed : q).sort((a, b) => b.w * PUNTEN[b.plek - 1] - a.w * PUNTEN[a.plek - 1] || (a.r[1] < b.r[1] ? 1 : -1)); return { n: L.length, z: pod.filter(x => x.plek === 1).length, p: pod.length, e: pod.some(x => x.r[2]) ? 1 : 0, b: s.slice(0, 3).map(x => [...x.r, x.plek]) }; };
const groot = u => u[2] === 'nk' ? .3 : GEWICHT[u[2]] * (/world-champ|olympic/.test(u[0]) ? 1.25 : u[6] && u[6] !== u[1] && !u[7] && (Date.parse(u[1]) - Date.parse(u[6])) / 864e5 >= 6 ? 1.2 : 1), nr = new Map(UCI.namen.map((n, i) => [n, i])), dit = rijen.filter(({ u }) => u[1].startsWith('' + nu) && u[3] !== 'ploegentijdrit');
for (const n of wie) {
  const i = nr.get(n), r = D.namen.findIndex(x => x[0] === n), w = dit.filter(({ u }) => u[4].includes(i) || u[5].includes(i)).map(({ u }) => ({ plek: u[4].indexOf(i) < 20 ? u[4].indexOf(i) + 1 : 0, w: groot(u), r: [u[0], u[1], u[7] || 0] })), c = D.W.filter(w => w.s === S[0].s && w.veld.includes(r)).map(w => ({ plek: w.top.indexOf(r) < 20 ? w.top.indexOf(r) + 1 : 0, w: C.gewicht(w) * (w.klasse === 'CM' ? 1.25 : 1), r: [w.id, w.datum, 0] }));
  P[n].jaar = { ...(w.length ? { alg: jaar(w) } : {}), ...(c.length ? { cross: jaar(c) } : {}) };
}
for (const r of S[0].lijst) { const p = P[cn(r)]; if (p) p.best.cross = r.best.slice(0, 3).map(({ w, plek }) => [w.id, w.datum, 0, plek]); }
for (const n of wie) { const r = D.namen.find(x => x[0] === n); if (r) P[n].land = r[1]; P[n].geboren = DATA.geboren.get(n) || (r && r[2]) || 0; P[n].weg = weg.indexOf(n) + 1; P[n].veld = veld.indexOf(n) + 1; }
writeFileSync('profieldata.json', JSON.stringify({ vandaag, nu, cross: S[0].s, tot: RANG.bijgewerkt, totCross: S[0].eind, aantal: weg.length, aantalCross: veld.length, P }));
console.log('Profielen:', wie.length, 'rensters');
