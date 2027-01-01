// Maakt de ranglijst (rangdata.js) opnieuw met de nieuwste uitslagen. Draait mee met de automatische taak.
// De regels komen precies overeen met de ranglijst van december 2026 (rang.js is niet bewaard, de formule is teruggerekend).
// rangbasis.json: afgesloten seizoenen, en per oudere koers bij welk terrein ze telt. Nieuwe koersen krijgen dat hier.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const Passend = createRequire(import.meta.url)('./passend.js');

const PUNTEN = [10, 7, 5, 4, 3.4, 3, 2.6, 2.2, 1.9, 1.6, 1.4, 1.2, 1, .9, .8, .7, .6, .5, .4, .3];
const GEWICHT = { wwt: 1, top: .8, etappe: .7, pro: .5, klein: .2, klein2: .08, nk: .1, etappe2: .1, belofte: .05, junior: .03 };
const DELEN = ['alg', 'vlak', 'sprint', 'heuvel', 'klim', 'kassei', 'tijdrit', 'ronde'], MINSTENS = { vlak: 3, sprint: 3, heuvel: 3, klim: 3, kassei: 2, tijdrit: 2, ronde: 2 };
const dag = s => Date.parse(s) / 864e5, klem = (x, a, b) => Math.min(b, Math.max(a, x)), r1 = x => Math.round(x * 10) / 10;
export const sleutel = u => [u[0], u[1], u[2], u[7] || 0].join(' ');

// Bij welk terrein telt een koers, en hoe zwaar? { heuvel: 1, klim: .3 }
export function delenVan(u, B, DATA) {
  const ronde = !!u[6] && u[6] !== u[1] && !u[7];
  if (ronde) return { ronde: 1 };
  if (u[3] === 'tijdrit') return { tijdrit: 1 };
  if (u[3] === 'ploegentijdrit') return {};
  const m = {}, oud = B.terrein[sleutel(u)];
  if (u[3] === 'kassei') m.kassei = 1;
  if (u[8] >= 20) m.sprint = 1;
  if (oud) { if (oud[0]) m.vlak = oud[0]; if (oud[1]) m.heuvel = oud[1]; if (oud[2]) m.klim = oud[2]; return m; }
  // Eendagskoers zonder vaste gegevens: zoals de vorige editie
  const eerder = !u[7] && u[2] !== 'wwt' && vorige(B, u);
  if (eerder) { if (eerder[0]) m.vlak = 1; if (eerder[1]) m.heuvel = 1; return m; }
  const [km, hm] = route(u, B, DATA), steil = km && hm ? hm / km : 0;
  if (u[3] === 'sprint') m.vlak = 1;
  else if (u[3] === 'klim' && u[7]) m.klim = steil ? klem(steil / 20, .9, 4 / 3) : 1;
  else if (u[3] === 'heuvel' || u[3] === 'klim') { m.heuvel = 1; const k = steil ? klem((steil - 14) / 10, 0, .5) : 0; if (k) m.klim = k; }
  return m;
}
function vorige(B, u) {
  if (!B.op) { B.op = new Map(); for (const k in B.terrein) { const [koers, datum, niveau, e] = k.split(' '); if (e === '0') { const l = B.op.get(koers + niveau) || []; l.push([datum, B.terrein[k]]); B.op.set(koers + niveau, l); } } }
  return ((B.op.get(u[0] + u[2]) || []).filter(x => x[0] < u[1] && (x[1][0] || x[1][1])).sort((a, b) => a[0] < b[0] ? 1 : -1)[0] || [])[1];
}
// Afstand en hoogtemeters, als de route in data.js staat
export function route(u, B, DATA) {
  const oud = B.route[sleutel(u)]; if (oud) return oud;
  const jaar = u[1].slice(0, 4), getal = t => +((t || '').match(/([\d.]+) hoogtemeters/) || [0, '0'])[1].replace('.', '');
  if (u[7]) { const k = DATA.kalender.find(k => k.koers === u[0] && k.start <= u[1] && k.eind >= u[1]), e = k && DATA.etappes[u[0]] && DATA.etappes[u[0]][u[7] - 1]; return e ? [e[2] || 0, getal(e[3])] : [0, 0]; }
  const t = (DATA.parcours || {})[u[0]] || ''; if (!t.includes('(' + jaar + ')')) return [0, 0];
  return [+(t.match(/^([\d,]+) km/) || [0, '0'])[1].replace(',', '.'), getal(t)];
}
// Stand op een dag. lopend = het seizoen is nog bezig: dan telt wie het laatste jaar reed, anders wie dat kalenderjaar reed.
export function stand(rijen, eind, jaar, lopend) {
  const R = new Map(), E = dag(eind);
  for (const { u, m } of rijen) {
    const t = E - dag(u[1]), w = GEWICHT[u[2]]; if (t < 0 || t > 1500 || !w) continue;
    const g = .5 ** (t / 365), groot = /^(wwt|etappe|pro)$/.test(u[2]) && (lopend ? t <= 365 : u[1].startsWith(jaar));
    const tel = (i, p) => {
      let x = R.get(i); if (!x) R.set(i, x = { starts: 0, groot: 0, p: {}, d: {}, n: {}, best: [] });
      if (t <= 730) x.starts++; if (groot) x.groot++;
      const bij = (k, s) => { x.p[k] = (x.p[k] || 0) + g * w * s * p; x.d[k] = (x.d[k] || 0) + g * Math.sqrt(w * s); if (t <= 730) x.n[k] = (x.n[k] || 0) + 1; };
      bij('alg', 1); for (const k in m) bij(k, m[k]);
      if (p) x.best.push([g * w * p, u, m, p]);
    };
    u[4].forEach((i, n) => tel(i, PUNTEN[n] || 0)); u[5].forEach(i => tel(i, 0));
  }
  const L = [...R].filter(([, x]) => x.starts >= 8 && x.groot), alg = x => x.p.alg / (x.d.alg + 1);
  const ruw = L.map(([i, x]) => [i, x, DELEN.map(k => k === 'alg' ? alg(x) ** .6 : (x.n[k] || 0) >= MINSTENS[k] ? (((x.p[k] || 0) + .5 * alg(x)) / ((x.d[k] || 0) + 1)) ** .6 : -1)]);
  const top = DELEN.map((_, k) => Math.max(...ruw.map(r => r[2][k]))), uit = ruw.map(([i, x, s]) => ({ i, x, s: s.map((v, k) => v < 0 ? -1 : r1(v / top[k] * 100)) }));
  return uit.sort((a, b) => b.s[0] - a.s[0] || a.i - b.i);
}

// De koersen en etappes van het nieuwste kalenderjaar voor "Wie past bij deze koers?"
export function pasbaar(DATA) {
  const jaar = DATA.kalender.map(k => k.start.slice(0, 4)).sort().pop(), uit = [];
  for (const k of DATA.kalender.filter(k => k.start.startsWith(jaar))) {
    const K = DATA.koersen[k.koers], ronde = k.eind !== k.start, rij = (e, dagNu, t, m) => m && uit.push({ s: k.koers + (e ? '-' + e : ''), k: k.koers, e, dag: dagNu, eind: k.eind, naam: K.naam, t, m });
    rij(0, k.start, ronde ? 'Eindklassement' : '', Passend.koers(DATA.profiel[k.koers], ronde, K.type));
    if (ronde) (DATA.etappes[k.koers] || []).forEach(([naam, terrein, km, extra], i) => {
      const hm = +((extra || '').match(/([\d.]+) hoogtemeters/) || [0, '0'])[1].replace('.', '');
      rij(i + 1, new Date(Date.parse(k.start) + i * 864e5).toISOString().slice(0, 10), `Etappe ${i + 1}: ${naam}`, Passend.etappe(terrein, km && hm ? hm / km : 0));
    });
  }
  return uit;
}

export function laad() {
  const c = vm.createContext({ console }); c.window = c;
  for (const f of ['weer', 'uitslagen', 'nieuw', 'finish', 'data']) vm.runInContext(readFileSync(f + '.js', 'utf8'), c);
  return vm.runInContext('({ DATA, UCI })', c);
}

if (process.argv[1] && process.argv[1].endsWith('maak-rang.mjs')) {
  const { DATA, UCI } = laad(), B = JSON.parse(readFileSync('rangbasis.json', 'utf8'));
  const rijen = UCI.uitslagen.filter(u => GEWICHT[u[2]]).map(u => ({ u, m: delenVan(u, B, DATA) }));
  // Het nieuwe seizoen begint in de ranglijst bij de eerste WorldTour- of ProSeries-koers
  const nu = rijen.filter(r => /^(wwt|etappe|pro)$/.test(r.u[2])).at(-1).u[1].slice(0, 4), laatste = rijen.at(-1).u[1], eind = laatste.slice(0, 4) > nu ? nu + '-12-31' : laatste;
  const namen = [], nr = new Map(), id = n => { if (!nr.has(n)) nr.set(n, namen.push(n) - 1); return nr.get(n); }; B.namen.forEach(id);
  const standen = { ...B.standen }; let S;
  for (let j = 2026; j <= +nu; j++) { S = stand(rijen, j < +nu ? j + '-12-31' : eind, '' + j, j === +nu && laatste.slice(0, 4) === nu); standen[j] = S.map(({ i, s }) => [id(UCI.namen[i]), ...s, DATA.ploeg(UCI.namen[i], '' + j)]); }
  const koersen = [], kn = new Map(), best = {};
  for (const { i, x } of S) {
    const l = x.best.sort((a, b) => b[0] - a[0] || (a[1][1] < b[1][1] ? 1 : -1)), kies = new Set(l.slice(0, 5));
    for (const k of DELEN.slice(1)) l.filter(b => b[2][k]).sort((a, b) => b[0] * b[2][k] - a[0] * a[2][k]).slice(0, 5).forEach(b => kies.add(b));
    if (!kies.size) continue;
    best[id(UCI.namen[i])] = l.filter(b => kies.has(b)).map(([, u, m]) => {
      const naam = DATA.koersen[u[0]].naam + (u[7] ? ', etappe ' + u[7] : ''); if (!kn.has(naam)) kn.set(naam, koersen.push(naam) - 1);
      const [km, hm] = route(u, B, DATA), d = Object.keys(m), oud = B.terrein[sleutel(u)], onzeker = oud ? oud[3] || 0 : 0;
      return [kn.get(naam), u[1], u[4].indexOf(i) + 1, d.sort((a, b) => m[b] - m[a]).map(k => DELEN.indexOf(k) - 1), km, hm, onzeker];
    });
  }
  const R = { bijgewerkt: eind, delen: DELEN, namen, geboren: namen.map(n => DATA.geboren.get(n) || 0), standen, volgend: nu === '2026' ? B.volgend : {}, koersen, fit: pasbaar(DATA), best, bron: B.bron, toets: B.toets };
  writeFileSync('rangdata.js', '// Gemaakt door maak-rang.mjs. Niet met de hand aanpassen.\nvar RANG = ' + JSON.stringify(R) + ';\n');
  console.log('Ranglijst', nu, 'tot en met', eind + ':', S.length, 'rensters');
}
