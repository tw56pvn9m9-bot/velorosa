// Haalt nieuwe uitslagen op bij UCI DataRide en voegt ze toe aan nieuw.js. Draait vanzelf via .github/workflows/uitslagen.yml.
// Zelf draaien: node haal-uitslagen.mjs [aantal dagen terug, standaard 21]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import * as U from './uci.mjs';

export function laad(...meer) {
  const c = vm.createContext({ console }); c.window = c;
  for (const f of ['weer', 'uitslagen', 'nieuw', ...(existsSync('finish.js') ? ['finish'] : []), 'data', ...meer]) vm.runInContext(readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
  return s => vm.runInContext(s, c);
}

// Welke rensters en koersen zijn al bekend?
export function register(DATA, UCI) {
  const op = new Map(), starts = new Map(), delen = UCI.namen.map(n => new Set(U.naamSleutel(n).split(' '))), alias = new Map(Object.entries(U.ALIAS).map(([a, b]) => [U.naamSleutel(a), b]));
  UCI.uitslagen.forEach(u => { if (u[1] > '2024') for (const l of [u[4], u[5]]) for (const i of l) starts.set(i, (starts.get(i) || 0) + 1); });
  const druk = (a, b) => (starts.get(b) || 0) - (starts.get(a) || 0), jaar = new Map();
  UCI.namen.forEach((n, i) => { const k = U.naamSleutel(n), g = UCI.geboren[i]; if (!op.has(k)) op.set(k, []); op.get(k).push(i); if (g) { if (!jaar.has(g)) jaar.set(g, []); jaar.get(g).push(i); } });
  const zoek = r => {
    const k = U.naamSleutel(r.naam); if (alias.has(k)) return alias.get(k);
    const l = (op.get(k) || []).slice().sort(druk), g = i => UCI.geboren[i];
    let x = l.find(i => r.geboren && g(i) === r.geboren) ?? l.find(i => !r.geboren || !g(i) || Math.abs(g(i) - r.geboren) <= 1);
    // Extra voornaam of dubbele achternaam: zelfde geboortejaar, en alle namen van de een komen voor bij de ander
    if (x === undefined && r.geboren) {
      const d = new Set(k.split(' ')), m = (jaar.get(r.geboren) || []).filter(i => { const e = delen[i], [a, b] = e.size < d.size ? [e, d] : [d, e]; return a.size > 1 && [...a].every(w => b.has(w)); });
      if (m.length === 1) x = m[0];
    }
    return x === undefined ? null : UCI.namen[x];
  }, al = new Map();
  const naam = r => { const k = r.naam + r.geboren; if (!al.has(k)) al.set(k, zoek(r)); return al.get(k); };
  return { naam };
}
// Wat voor terrein was het? Vaste koersen en bekende routes gaan voor, dan de vorige editie, dan de rensters die vooraan reden.
export function maakTerrein(DATA) {
  const N = ['sprint', 'kassei', 'heuvel', 'klim'], P = [10, 7, 5, 4, 3.4, 3, 2.6, 2.2, 1.9, 1.6], T = {}, A = {};
  for (const t of N) { T[t] = new Map(); A[t] = 0; }
  for (const u of DATA.uitslagen) if (T[u.type] && !/^(punten|berg|jongeren)$/.test(u.niveau)) u.podium.slice(0, 10).forEach((r, i) => T[u.type].set(r, (T[u.type].get(r) || 0) + P[i]));
  for (const t of N) A[t] = [...T[t].values()].reduce((a, b) => a + b, 0);
  const schat = (top, groep, eerder) => {
    const s = { sprint: 0, kassei: -1, heuvel: 0, klim: 0 };
    for (const [i, r] of top.slice(0, 10).entries()) { const v = N.map(t => ((T[t].get(r) || 0) + 1) / A[t]), som = v.reduce((a, b) => a + b, 0); N.forEach((t, j) => { s[t] += P[i] / 41 * v[j] / som; }); }
    if (groep >= 20) s.sprint += .35; else if (groep <= 3) s.sprint -= .25;
    if (eerder && s[eerder] !== undefined) s[eerder] += .3;
    return N.filter(t => t !== 'kassei' || eerder === 'kassei').sort((a, b) => s[b] - s[a])[0];
  };
  return ({ koers, datum, niveau, etappe, tijdrit, top, groep }) => {
    if (tijdrit) return 'tijdrit';
    const vast = DATA.koersen[koers];
    if (niveau === 'wwt' && vast && vast.type) return vast.type;
    if (niveau === 'etappe') {
      const v = ((DATA.terreinVooraf || {})[koers + datum.slice(0, 4)] || '').split(' ')[etappe - 1], k = DATA.kalender.find(k => k.koers === koers && k.start <= datum && k.eind >= datum), e = k && DATA.etappes[koers] && DATA.etappes[koers][etappe - 1];
      if (v) return v; if (e) return e[1];
    }
    const vorige = etappe ? null : DATA.uitslagen.filter(u => u.koers === koers && !u.etappe && u.datum < datum && u.niveau === niveau).pop();
    return schat(top, groep, vorige && vorige.type);
  };
}

// Eén koers van de UCI naar rijen. haal = functies uit uci.mjs (of nagebootst bij een test).
export async function koersRijen(c, cat, ctx, haal, wil = () => true) {
  const { DATA, naam, terrein } = ctx, start = U.dag(c.StartDate), eind = U.dag(c.EndDate), ronde = /^2\./.test(c.ClassCode || ''), uit = [];
  for (const r of await haal.ritten(c.CompetitionId)) {
    const rit = /^(Stage|Prologue)/i.test(r.RaceName) || r.RaceCode === 'S', nr = rit ? +(/\d+/.exec(r.RaceName) || [0])[0] : 0, datum = U.dag(r.EndDate), tijdrit = r.RaceTypeCode === 'ITT';
    if (r.CategoryCode !== U.VROUWEN[cat] || !/^(IRR|ITT)$/.test(r.RaceTypeCode) || !wil(c, cat, datum, r)) continue;
    const niv = U.niveau(c, cat, rit), koers = U.koersSleutel(c, cat, tijdrit, ronde), alle = [];
    for (const e of await haal.onderdelen(r.Id)) {
      if (e.IsTeamEvent) continue;
      const n = e.EventName || '', soort = /points/i.test(n) ? 'punten' : /mountain/i.test(n) ? 'berg' : /youth|young|team|sprint|combin/i.test(n) ? '' : 'hoofd';
      if (soort === 'hoofd' && rit && /general/i.test(n)) continue;   // tussenstand
      if (soort === 'hoofd' ? alle.some(x => x.soort === 'hoofd') : !soort || rit || niv !== 'wwt' || !ronde) continue;
      const L = U.leesUitslag(await haal.uitslag(e.EventId)); if (L.op.length < 3) continue;
      alle.push({ soort, L, n });
    }
    const H = alle.find(x => x.soort === 'hoofd'); if (!H) continue;
    const nm = l => l.map(x => { const n = naam(x); ctx.geboren.set(n, x.geboren); return n; }), op = nm(H.L.op), weg = nm(H.L.uit), t = H.L.tijden, groep = tijdrit && H.L.groep ? 1 : H.L.groep;
    H.L.op.concat(H.L.uit).forEach((x, i) => { if (x.ploeg && !/^(CM|CC|JO|JC|JR)$/.test(c.ClassCode)) ctx.ploeg(datum.slice(0, 4), i < op.length ? op[i] : weg[i - op.length], x.ploeg); });
    const eerste = ronde && !rit ? start : 0, type = terrein({ koers, datum, niveau: niv, etappe: nr, tijdrit: tijdrit && (rit || !ronde), top: op, groep });
    ctx.koersnaam(koers, c, cat, tijdrit && !ronde);
    uit.push({ rij: [koers, datum, niv, type, op.slice(0, 20), op.slice(20).concat(weg), eerste, nr, groep, c.CountryIsoCode3 || '', t ? (rit && niv === 'etappe' ? t : t.slice(0, 20)) : 0, op.length] });
    if (niv === 'wwt' && ronde) {
      const veld = op.concat(weg);
      for (const x of alle) if (x !== H) { const p = nm(x.L.op); uit.push({ rij: [koers, datum, x.soort, 'sprint', p.slice(0, 20), veld.filter(r => !p.slice(0, 20).includes(r)), start, 0, 0, '', 0] }); }
      const g = (DATA.jongerengrens || {})[koers] || 22, jong = op.filter(r => { const b = ctx.geboren.get(r); return b && datum.slice(0, 4) - b <= g; });
      if (jong.length > 2) uit.push({ rij: [koers, datum, 'jongeren', type, jong.slice(0, 20), jong.slice(20), start, 0] });
    }
  }
  return uit;
}
export const rijSleutel = u => [u[0], u[1], u[2], u[7] || 0].join(' ');

export function context(DATA, UCI) {
  const ctx = { DATA, naam: null, terrein: maakTerrein(DATA), geboren: new Map(), ploegen: {}, koersen: {} };
  const reg = register(DATA, UCI), eigen = new Map();
  ctx.naam = x => { const k = reg.naam(x); if (k) return k; const s = U.naamSleutel(x.naam); if (!eigen.has(s)) eigen.set(s, U.mooi(x.naam)); return eigen.get(s); };
  ctx.ploeg = (jaar, naam, ploeg) => { (ctx.ploegen[jaar] = ctx.ploegen[jaar] || new Map()).set(naam, ploeg); };
  ctx.koersnaam = (k, c, cat, tijdrit) => { if (!DATA.koersen[k]) ctx.koersen[k] = { naam: c.CompetitionName.replace(/\s*\b20\d\d\b\s*/g, ' ').trim() + { 23: '', 27: ', beloften', 25: ', junioren' }[cat] + (tijdrit ? ', tijdrit' : '') }; };
  return ctx;
}

// Voegt rijen met rensternamen toe aan de inhoud van nieuw.js (die met nummers werkt)
export function voegToe(N, rijen, ctx, nu) {
  const nr = new Map(N.namen.map((n, i) => [n, i])), id = n => { if (!nr.has(n)) { nr.set(n, N.namen.length); N.namen.push(n); N.geboren.push(ctx.geboren.get(n) || 0); } return nr.get(n); };
  for (const { rij } of rijen) { const k = rijSleutel(rij); N.uitslagen = N.uitslagen.filter(u => rijSleutel(u) !== k); N.uitslagen.push([...rij.slice(0, 4), rij[4].map(id), rij[5].map(id), ...rij.slice(6)]); N.gezien[k] = N.gezien[k] || nu; if (ctx.koersen[rij[0]]) N.koersen[rij[0]] = ctx.koersen[rij[0]]; }
  for (const j in ctx.ploegen) {
    const l = N.ploegen[j] = N.ploegen[j] || [], plek = new Map(); for (let i = 0; i < l.length; i += 2) plek.set(l[i], i);
    for (const [n, p] of ctx.ploegen[j]) { if (!nr.has(n)) continue; let q = N.ploegNamen.indexOf(p); if (q < 0) q = N.ploegNamen.push(p) - 1; const r = nr.get(n); if (plek.has(r)) l[plek.get(r) + 1] = q; else { plek.set(r, l.length); l.push(r, q); } }
  }
  N.uitslagen.sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
}
export const schrijf = N => `// Uitslagen die haal-uitslagen.mjs vanzelf toevoegt (UCI DataRide). Niet met de hand aanpassen.
// Per regel: koers, datum, niveau, terrein, top 20, overige starters (nummers verwijzen naar namen), eerste dag van de ronde, etappenummer, grootte kopgroep, land, achterstanden in seconden
// niveau: wwt, pro, klein (klasse 1), klein2 (klasse 2 en overig), top (WK, EK, Spelen), nk, etappe (WorldTour), etappe2 (andere rondes), junior, belofte, of een klassement: punten, berg, jongeren
var UCI_NIEUW = { gezien:${JSON.stringify(N.gezien)},
namen:${JSON.stringify(N.namen)},
geboren:${JSON.stringify(N.geboren)},
ploegNamen:${JSON.stringify(N.ploegNamen)},
ploegen:${JSON.stringify(N.ploegen)},
koersen:${JSON.stringify(N.koersen)},
uitslagen:[
${N.uitslagen.map(u => JSON.stringify(u)).join(',\n')}
] };
if (typeof module !== "undefined") module.exports = UCI_NIEUW;
`;

// Wijkt de opgehaalde uitslag af van wat er al staat?
const anders = (N, rij) => { const o = N.uitslagen.find(u => rijSleutel(u) === rijSleutel(rij)), l = x => x.map(i => N.namen[i]).join(); return !o || l(o[4]) !== rij[4].join() || l(o[5]) !== rij[5].join() || JSON.stringify(o[10]) !== JSON.stringify(rij[10]); };

async function draai() {
  const terug = +(process.argv[2] || 21), nu = new Date(), vandaag = U.dag(String(+nu)), sinds = U.dag(String(nu - terug * 864e5));
  const js = laad(), DATA = js('DATA'), UCI = js('UCI'), N = JSON.parse(js('JSON.stringify(UCI_NIEUW)')), ctx = context(DATA, UCI);
  const bekend = new Set(DATA.uitslagen.map(u => rijSleutel([u.koers, u.datum, u.niveau, 0, 0, 0, 0, u.etappe])));
  // Uitslagen van de laatste week halen we nog eens op: de UCI verbetert er soms een
  const vers = k => N.gezien[k] && nu - new Date(N.gezien[k]) < 7 * 864e5;
  const nieuw = k => !bekend.has(k) || vers(k);
  const wil = (c, cat, datum, r) => {
    const rit = /^(Stage|Prologue)/i.test(r.RaceName) || r.RaceCode === 'S', nr = rit ? +(/\d+/.exec(r.RaceName) || [0])[0] : 0;
    return datum >= sinds && datum <= vandaag && nieuw(rijSleutel([U.koersSleutel(c, cat, r.RaceTypeCode === 'ITT', /^2\./.test(c.ClassCode || '')), datum, U.niveau(c, cat, rit), 0, 0, 0, 0, nr]));
  };
  const seizoenen = (await U.seizoenen()).filter(s => U.dag(s.StartDate) <= vandaag && U.dag(s.EndDate) >= sinds);
  if (!seizoenen.length) throw new Error('Geen seizoen gevonden bij de UCI');
  const rijen = [], gehad = new Set(); let bekeken = 0, fouten = 0;
  for (const s of seizoenen) for (const cat of Object.keys(U.CATEGORIE)) {
    const lijst = (await U.koersen(s.Id, cat)).filter(c => U.dag(c.EndDate) >= sinds && U.dag(c.StartDate) <= vandaag);
    for (const c of lijst) {
      bekeken++;
      // Eén vreemde koers mag de rest niet tegenhouden; de volgende keer proberen we haar opnieuw
      try { for (const x of await koersRijen(c, +cat, ctx, U, wil)) { const k = rijSleutel(x.rij); if (!nieuw(k) || gehad.has(k)) continue; gehad.add(k); if (!bekend.has(k) || anders(N, x.rij)) rijen.push(x); } }
      catch (e) { fouten++; console.log('Overgeslagen:', c.CompetitionName, '-', e.message); }
    }
  }
  console.log(`${bekeken} koersen bekeken sinds ${sinds}, ${rijen.length} nieuwe of verbeterde uitslagen, ${fouten} fouten`);
  for (const { rij } of rijen) console.log(' ', rij[1], rij[0], rij[2], rij[3], rij[7] ? 'etappe ' + rij[7] : '', '-', rij[4][0]);
  if (bekeken && fouten === bekeken) throw new Error('Alle koersen mislukten');
  if (!rijen.length) return;
  voegToe(N, rijen, ctx, nu.toISOString());
  const tekst = schrijf(N), proef = vm.createContext({}); vm.runInContext(tekst, proef);   // leesbaar? pas dan opslaan
  writeFileSync('nieuw.js', tekst);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await draai();
