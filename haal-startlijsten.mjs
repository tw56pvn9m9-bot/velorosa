// Haalt de startlijsten op van koersen die binnenkort beginnen of al bezig zijn, en zet ze in startlijsten.js. Bron: Domestique.
//   node haal-startlijsten.mjs            ophalen
//   node haal-startlijsten.mjs test 2026  vergelijkt de lijsten van een oud seizoen met wie er volgens de UCI echt startte
// Lukt een koers niet, dan blijft haar vorige lijst staan. De rekenaar en de site gebruiken een lijst pas als ze bijna compleet is (klaar).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import vm from 'node:vm';
const DAGEN = 21, BASIS = 'https://www.domestiquecycling.com/en/cycling-races/';
const c = vm.createContext({ console }); c.window = c;
for (const f of ['weer', 'uitslagen', 'nieuw', 'finish', 'kalender', 'data', ...(existsSync('startlijsten.js') ? ['startlijsten'] : [])]) vm.runInContext(readFileSync(f + '.js', 'utf8'), c);
const DATA = vm.runInContext('DATA', c), OUD = JSON.parse(JSON.stringify(c.STARTLIJSTEN || {})), vandaag = new Date().toISOString().slice(0, 10);
const haal = async url => (await promisify(execFile)('curl', ['-sfL', '--compressed', '-m', '40', '--retry', '2', '-A', 'Mozilla/5.0', url], { maxBuffer: 3e7 }).catch(e => { throw Error('curl ' + e.code); })).stdout;
const plat = s => s.replace(/[łŁ]/g, 'l').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/ß/g, 'ss').replace(/[đĐ]/g, 'd').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const woorden = s => plat(s).split(/[^a-z]+/).filter(Boolean);

// ---- Namen: Domestique en de UCI schrijven ze niet altijd hetzelfde ----
const keer = new Map(); for (const u of DATA.uitslagen) for (const r of u.starters || u.podium) keer.set(r, (keer.get(r) || 0) + 1);
const BEKEND = [...keer].map(([n, x]) => ({ n, x, w: woorden(n) })), opSleutel = new Map(), opWoord = new Map();
for (const b of BEKEND) {
  const s = [...b.w].sort().join(' '); if (!opSleutel.has(s) || opSleutel.get(s).x < b.x) opSleutel.set(s, b);
  for (const w of new Set(b.w)) { if (!opWoord.has(w)) opWoord.set(w, []); opWoord.get(w).push(b); }
}
const ROEPNAAM = { 'Rebecca Gardiner': 'Becky Gardiner' };
function koppel(r) {
  if (ROEPNAAM[r.title]) return ROEPNAAM[r.title];
  // De naam in het adres is soms nog de oude, bijvoorbeeld van vóór een huwelijk
  const vormen = [r.title || '', `${r.firstName || ''} ${r.lastName || ''}`, ((r.url || '').match(/riders\/([^/]+)/) || [])[1] || ''].map(woorden).filter(w => w.length > 1);
  for (const w of vormen) { const b = opSleutel.get([...w].sort().join(' ')); if (b) return b.n; }
  for (const w of vormen) {
    const [v, ...a] = w, kan = [...new Set(a.flatMap(x => opWoord.get(x) || []))].map(b => ({ b, gelijk: w.filter(x => b.w.includes(x)).length, kort: Math.min(w.length, b.w.length) }))
      .filter(({ b, gelijk, kort }) => gelijk === kort || (a.every(x => b.w.includes(x)) && (b.w[0].slice(0, 3) === v.slice(0, 3) || a.length > 1))).filter(x => x.b.w[0][0] === v[0] || x.gelijk === x.kort || a.length > 1).sort((p, q) => q.gelijk - p.gelijk || q.b.x - p.b.x);
    if (kan.length) return kan[0].b.n;
  }
  return null;
}
function lees(html) {
  const i = html.indexOf('"startList":['); if (i < 0) throw Error('geen startlijst op de pagina');
  // Het einde van de lijst zoeken zonder de rest van de pagina te hoeven ontleden
  let j = i + 12, diep = 0, tekst = false; for (; j < html.length; j++) { const t = html[j]; if (tekst) { if (t === '\\') j++; else if (t === '"') tekst = false; } else if (t === '"') tekst = true; else if (t === '[' || t === '{') diep++; else if ((t === ']' || t === '}') && !--diep) break; }
  const P = JSON.parse(html.slice(i + 12, j + 1)), nieuw = [], uit = [], gezien = new Set();
  const ploegen = P.map(p => [p.name, (p.riders || []).slice().sort((a, b) => (a.startNumber || 999) - (b.startNumber || 999)).map(r => { const b = koppel(r), n = b || r.title || `${r.firstName || ''} ${r.lastName || ''}`.trim(); if (!n || gezien.has(n)) return null; gezien.add(n); if (!b) nieuw.push(n); if (r.stillInTheRace === false) uit.push(n); return n; }).filter(Boolean)]);
  const n = gezien.size, vol = ploegen.filter(p => p[1].length >= 4).length;
  return { ploegen, uit, nieuw, n, vol, klaar: n >= 40 && vol >= .8 * ploegen.length };
}
const tegelijk = async (l, n, f) => { const uit = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) { const k = i++; uit[k] = await f(l[k]); } })); return uit; };
// Alle vrouwenkoersen op de kalender van Domestique, met hun adres
async function kalender(jaar = '') {
  const html = await haal(BASIS + (jaar && jaar + '/')), iso = s => s.split('.').reverse().join('-'), uit = [];
  for (const [, r] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const d = r.match(/\d\d\.\d\d\.\d{4}/g), a = r.match(/href="([^"]*\/cycling-races\/[^"]+)"/), t = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/&#0?39;|&rsquo;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim());
    if (d && a && t[2] === 'Women') uit.push({ start: iso(d[0]), eind: iso(d[1] || d[0]), naam: t[1], klasse: t[3], url: a[1].replace(/\/?$/, '/') });
  }
  if (!uit.length) throw Error('kalender niet te lezen'); return uit;
}

if (process.argv[2] === 'test') {
  const jaar = process.argv[3], K = (await kalender(jaar)).filter(k => k.klasse.endsWith('WWT')); let A = 0, B = 0, C = 0;
  const R = DATA.uitslagen.filter(u => u.datum.startsWith(jaar) && u.niveau === 'wwt' && !u.etappe), mis = [];
  await tegelijk(K, 5, async k => {
    const u = R.find(u => (u.start || u.datum) === k.start) || R.find(u => u.datum === k.eind); if (!u) { console.log('geen uitslag bij', k.naam, k.start); return; }
    try { const s = lees(await haal(k.url + 'startlist/')), N = new Set(s.ploegen.flatMap(p => p[1])), echt = u.starters || u.podium, goed = echt.filter(r => N.has(r)).length;
      A += goed; B += echt.length; C += N.size; mis.push(...echt.filter(r => !N.has(r)).map(r => r + ' @' + u.koers), ...s.nieuw.map(r => '+' + r + ' @' + u.koers));
      console.log(`${k.naam}: ${goed} van ${echt.length} starters gevonden, lijst telt ${N.size}${s.klaar ? '' : ' NIET KLAAR'}`);
    } catch (e) { console.log(k.naam, 'FOUT', e.message); }
  });
  console.log(`\nSamen ${A} van ${B} starters (${(100 * A / B).toFixed(1)}%), ${C} namen op de lijsten\n${mis.sort().join('\n')}`); process.exit();
}

const plus = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10), grens = plus(vandaag, DAGEN), sleutel = k => k.koers + k.eind;
const straks = [...DATA.kalender, ...DATA.overig.filter(k => k.zeker).map(k => ({ ...k, laatst: k.tot }))].filter(k => (k.laatst || k.eind) >= vandaag && k.start <= grens);
const uit = {}; for (const [s, v] of Object.entries(OUD)) if (s.slice(-10) >= plus(vandaag, -7)) uit[s] = v;
const regels = vm.runInContext('KALENDER', c).koersen, fout = [];
const D = straks.length ? await kalender() : [];
await tegelijk(straks, 3, async k => {
  const s = sleutel(k), n = DATA.koersen[k.koers].naam, r = regels.find(r => r[4] === k.koers), d = r ? D.find(d => d.start === r[0] && d.naam === r[2]) : D.find(d => d.start === k.start && d.klasse.endsWith('WWT'));
  if (!d) { fout.push(n + ': staat niet op de kalender van Domestique'); return; }
  try {
    const { ploegen, uit: weg, n: aantal, vol, klaar } = lees(await haal(d.url + 'startlist/')), had = uit[s];
    if (!aantal) { console.log(`${n}: nog geen namen${ploegen.length ? `, wel ${ploegen.length} ploegen` : ''}`); return; }
    if (had && had.klaar && !klaar) { fout.push(`${n}: lijst werd opeens korter, de vorige blijft staan`); return; }
    const bezig = k.start <= vandaag ? weg : [], zelfde = had && JSON.stringify([had.ploegen, had.uit, had.klaar]) === JSON.stringify([ploegen, bezig, klaar]);
    uit[s] = zelfde ? had : { op: vandaag, klaar, vol, url: d.url + 'startlist/', ploegen, uit: bezig };
    console.log(`${n}: ${aantal} rensters, ${vol} van ${ploegen.length} ploegen compleet${klaar ? ', in gebruik' : ', nog niet in gebruik'}`);
  } catch (e) { fout.push(`${n}: ${e.message}`); }
});
const nieuw = '// Gemaakt door haal-startlijsten.mjs. Niet met de hand aanpassen. Per koers: ploegen met rensters, en wie er tijdens een ronde is uitgestapt.\nvar STARTLIJSTEN = {' + Object.keys(uit).sort().map(s => '\n' + JSON.stringify(s) + ':' + JSON.stringify(uit[s])).join(',') + '\n};\n';
if (!existsSync('startlijsten.js') || readFileSync('startlijsten.js', 'utf8') !== nieuw) writeFileSync('startlijsten.js', nieuw);
if (fout.length) console.log('::warning::Startlijsten: ' + fout.join('; '));
console.log(`${straks.length} koersen bekeken, ${Object.keys(uit).length} startlijsten bewaard`);
