// Haalt de inschrijflijsten op van veldrijden en mountainbike, en zet ze in disciplines/startlijsten.json.
//   node haal-disciplinestartlijsten.mjs         ophalen voor wedstrijden in de komende twee weken
//   node haal-disciplinestartlijsten.mjs test    vergelijkt oude lijsten met wie er echt startte, en kijkt of de voorspelling er beter van wordt
// Bronnen: ChronoRace (tijdwaarneming van de UCI: Wereldbekers, soms een WK) de Europese bond UEC (EK's) de sites van de Wereldbeker veldrijden en de Superprestige, en de bonden van België en Nederland (BK en NK veldrijden). Leest pdf's, dus heeft pdftotext nodig (poppler-utils).
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zoeker } from './startnamen.mjs';
const DAGEN = 14, CR = 'https://chronorace.blob.core.windows.net/webresources/', UEC = 'https://www.uec.ch', BESTAND = 'disciplines/startlijsten.json';
const doe = promisify(execFile), map = mkdtempSync(join(tmpdir(), 'start-')), plus = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10), vandaag = new Date().toISOString().slice(0, 10);
process.on('exit', () => rmSync(map, { recursive: true, force: true }));
// null = bestaat (nog) niet; een andere storing geeft een fout
async function haal(url, bestand, koppen = []) {
  const { stdout } = await doe('curl', ['-sgL', ...koppen.flatMap(k => ['-H', k]), '-m', '40', '--retry', '2', '-A', 'koersvrouw-startlijsten/1.0', '-w', '\n%{http_code}', ...(bestand ? ['-o', bestand] : []), url], { maxBuffer: 2e7 }).catch(e => { throw Error('curl ' + e.code); });
  const k = stdout.lastIndexOf('\n'), code = stdout.slice(k + 1); if (code === '404') return null; if (code !== '200') throw Error(`${new URL(url).host} gaf ${code}`); return bestand || stdout.slice(0, k);
}
let nr = 0;
async function bladen(url) { const f = await haal(url, join(map, nr++ + '.pdf')); return f && (await doe('pdftotext', ['-raw', f, '-'], { maxBuffer: 2e7 })).stdout.split('\f'); }
// Namen staan er als ACHTERNAAM Voornaam. Een S- ervoor betekent reserve
function namen(tekst) {
  const uit = new Set();
  for (const r of tekst.split('\n')) if (!/\bNAT\b.*\b(YOB|UCI)\b|\bUCI (ID|Rank)\b/i.test(r)) for (const m of r.matchAll(/((?:\p{Lu}[\p{Lu}\p{M}'’.ß-]*\p{Lu}[ -])+)((?:\p{Lu}\p{Ll}[\p{L}\p{M}'’-]*[ -]?)+)/gu)) if (!/S-\s*\d+\s*(\*\s*)?$/.test(r.slice(0, m.index))) uit.add(m[2].trim() + ' ' + m[1].trim());
  return [...uit];
}
async function chronorace(s, start, eind) {
  const soort = { cross: 'cro', mtb: 'mtb' }[s]; if (!soort) return null;
  // Een mountainbikeweekend begint bij ChronoRace soms een paar dagen eerder. Bij veldrijden hoort de datum precies te kloppen
  for (let d = plus(start, s === 'mtb' ? -2 : 0); d <= (s === 'mtb' ? eind : start); d = plus(d, 1)) {
    const c = d.replace(/-/g, '') + '_' + soort, O = {};
    const url = `${CR}${c}/entrylist.pdf`, b = await bladen(url); if (!b) continue;
    for (const p of b) { if (!/^(Start time.*)?\s*Women Elite\s*$/m.test(p)) continue; const o = s === 'cross' ? 'CX' : /SHORT TRACK/.test(p) ? 'XCC' : /OLYMPIC/.test(p) ? 'XCO' : /DOWNHILL/.test(p) ? 'DHI' : ''; if (o) O[o] = [...new Set([...(O[o] || []), ...namen(p)])]; }
    if (Object.keys(O).length) return { bron: 'ChronoRace', url, O };
  }
  return null;
}
// De site van de wedstrijd zelf: bij de Wereldbeker veldrijden en de Superprestige staat bij 'Elite Vrouwen' een pdf met deelnemers, tot de uitslag er is
const SITES = [[k => k.klasse === 'CDM', 'https://www.ucicyclocrossworldcup.com', 'de site van de Wereldbeker'], [k => /superprestige/i.test(k.naam), 'https://www.superprestigecyclocross.be', 'de site van de Superprestige']];
const plat = x => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
async function organisator(k) {
  const [, site, bron] = SITES.find(([past]) => past(k)) || []; if (!site) return null;
  const t = await haal(`${site}/nl/kalender`), [j, m, d] = k.start.split('-').map(Number), seizoen = m > 6 ? `${j}-${j + 1}` : `${j - 1}-${j}`; if (!t) return null;
  const pag = [...new Set([...t.matchAll(/href="([^"]*\/kalender\/(\d{4}-\d{4})\/([^"\/?#]+))"/g)].filter(x => x[2] === seizoen && plat(k.naam).includes(plat(x[3]).replace(/-?\d+$/, ''))).map(x => x[1]))];
  for (const p of pag) {
    const h = p.startsWith(site + '/') && await haal(p); if (!h || !new RegExp(`\\b${d} ${MND[m - 1]} ${j}\\b`, 'i').test(h)) continue;   // de datum moet kloppen
    const blok = h.split('next-race-programma-title').find(x => /^"[^>]*>\s*Elite Vrouwen\s*</.test(x)), url = ((blok || '').match(/href="([^"]*\/file_participants\/[^"]*\.pdf[^"]*)"/) || [])[1];
    if (!url || !url.startsWith(site + '/')) continue; const b = await bladen(url), n = b ? namen(b.join('\n')) : []; if (n.length) return { bron, url, O: { CX: n } };
  }
  return null;
}
// BK: de Belgische bond zet een pdf online met naast elkaar een kolom per categorie. Elite en beloften rijden samen, dus alle drie de kolommen tellen
const BB = 'https://www.belgiancycling.be';
function kolommen(tekst) {
  const uit = [], regels = tekst.split('\n'), kop = /(Vrouwen|Mannen|Meisjes|Jongens) - (Femmes|Hommes|Filles|Garçons) (\S+)( \d)?/g; let X = [];
  for (const r of regels) {
    const K = [...r.matchAll(kop)].map(m => ({ x: m.index, ja: m[1] === 'Vrouwen' && /^(Elite|U23)$/.test(m[3]) }));
    for (const m of r.matchAll(/\b\d{1,3}\s+(?=\p{Lu}{2})\S+(?: \S+)*/gu)) { const k = X.map(o => [Math.abs(o.x - m.index), o]).sort((a, b) => a[0] - b[0])[0]; if (k && k[0] < 20 && k[1].ja) uit.push(...namen(m[0])); }
    for (const k of K) X = [...X.filter(o => Math.abs(o.x - k.x) > 20), k];   // daarna pas: naast een kop kan nog een naam uit een andere kolom staan
  }
  return uit;
}
async function belgie(k) {
  const h = await haal(`${BB}/disciplines/veldrijden/belgische-kampioenschappen/bk-veldrijden-elite-u23-juniors-u17`); if (!h) return null;
  const dagen = new Set([k.start, k.eind].map(d => d.split('-').reverse().join('/')));
  for (const [, url] of h.matchAll(/href="([^"]*\.pdf)"[^>]*>\s*<span>\s*Deelnemers/g)) {
    if (!url.startsWith(BB + '/')) continue; const f = await haal(url, join(map, nr++ + '.pdf')); if (!f) continue;
    const t = (await doe('pdftotext', ['-layout', f, '-'], { maxBuffer: 2e7 })).stdout; if (!/Cyclo-Cross/i.test(t) || ![...t.matchAll(/\d\d\/\d\d\/\d{4}/g)].some(d => dagen.has(d[0]))) continue;   // van dit jaar?
    const n = kolommen(t); if (n.length) return { bron: 'de Belgische wielerbond', url, O: { CX: n } };
  }
  return null;
}
// NK: de KNWU-pagina verwijst per categorie naar mijn.knwu.nl, dat de namen hier ophaalt. Zolang de inschrijving open is, is de lijst niet compleet en wachten we
const KNWU = 'https://www.knwu.nl/kampioenschappen/nk-veldrijden', FOYS = 'https://api.foys.io/cycling/public-api/v1/races', BOND = '2e38d9ea-84bb-452a-b58b-669352b0a2c6';
async function nederland(k, altijd) {
  const h = await haal(KNWU); if (!h) return null; const n = [], wil = [...h.matchAll(/href="https:\/\/mijn\.knwu\.nl\/calendar\/races\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g)].filter(m => /Elite|Belofte/.test(m[2]) && /\(V\)/.test(m[2])); if (wil.length < 2) return null;   // elite en beloften rijden samen
  for (const [, id] of wil) {
    const kop = ['x-organisationid: ' + BOND], w = JSON.parse(await haal(`${FOYS}/${id}`, '', kop) || '{}'), dag = (w.date || '').slice(0, 10); if (dag < k.start || dag > k.eind) return null;
    const dicht = (w.priceRanges || []).map(x => x.to || '').sort().pop(); if (!altijd && new Date().toISOString() < (dicht || plus(k.start, -2))) return null;
    for (const p of JSON.parse(await haal(`${FOYS}/race-participants?maxResultCount=999&raceId=${id}&statusIds[0].value=Approved&statusIds[1].value=Attending`, '', kop) || '[]')) if (p.personName) n.push(p.personName.trim().replace(/^\p{Ll}/u, c => c.toUpperCase()));
  }
  return n.length ? { bron: 'de KNWU', url: KNWU, O: { CX: n } } : null;
}
const EK = { cross: ['cyclocross', /cyclo-cross-european/], mtb: ['MTB', /mountain-bike-european|mtb-european/], dhi: ['MTB', /downhill-european/] };
async function uec(s, jaar, dhi, pagina) {
  const [lijst, re] = EK[dhi ? 'dhi' : s], t = pagina ? '' : await haal(`${UEC}/en/${lijst}`), p = pagina || ((t || '').match(/href="(\/en\/event\/\d+\/[^"]*)"/g) || []).map(x => x.slice(6, -1)).find(x => re.test(x) && x.includes(`/${jaar}-`)); if (!p) return null;
  const h = await haal(UEC + p); if (!h) return null;
  const pdf = [...new Set([...h.matchAll(/href="([^"]*\.pdf)"/g)].map(m => m[1].replace(/^http:/, 'https:').replace(/ /g, '%20')))], naam = x => decodeURIComponent(x.split('/').pop()).toLowerCase();
  // Eerst een lijst met alleen de vrouwen, anders het blok 'Women elite' uit een lijst met alles
  const vrouw = pdf.find(x => /entry/.test(naam(x)) && /wom|_we\b/.test(naam(x)) && !/jun|u23|23|park|flat/.test(naam(x))), alles = pdf.find(x => /^startlist_uec|entry.*(elite|agonisti)/.test(naam(x)) && !/men|master/.test(naam(x)));
  for (const url of [vrouw, alles].filter(Boolean)) {
    const b = await bladen(url).catch(() => null); if (!b) continue; let tekst = b.join('\n');
    if (url === alles && url !== vrouw) { const r = tekst.split('\n'), i = r.findIndex(x => /^\s*(WOMEN ELITE|ELITE WOMEN|ELITE F|WOMEN)\s*$/i.test(x)); if (i < 0) continue; const kop = /^\s*((WO)?MEN|U\d\d|JUNIOR|ELITE|MASTER)\b[A-Z0-9 ]*$/, e = r.findIndex((x, k) => k > i && kop.test(x) && x.trim() !== r[i].trim()); tekst = r.slice(i + 1, e < 0 ? undefined : e).join('\n'); }
    const n = namen(tekst); if (n.length > 5) return { bron: 'UEC', url, O: { [dhi ? 'DHI' : { cross: 'CX', mtb: 'XCO' }[s]]: n } };
  }
  return null;
}
const ZOEK = {}, koppel = (s, r) => {
  if (!ZOEK[s]) { const D = JSON.parse(readFileSync(`disciplines/${s}.json`, 'utf8')), t = new Map(); for (const w of D.wedstrijden) for (const i of [...w.top, ...w.af]) { const n = D.namen[i][0]; if (n.length > 3) t.set(n, (t.get(n) || 0) + 1); for (const l of w.leden || []) for (const m of l) t.set(m, (t.get(m) || 0) + 1); } ZOEK[s] = zoeker(t); }
  const nieuw = {}; for (const [o, l] of Object.entries(r.O)) { nieuw[o] = [...new Set(l.map(n => ZOEK[s]([n]) || n.replace(/(\p{Lu})([\p{Lu}]+)/gu, (_, a, b) => a + b.toLowerCase())))]; if (nieuw[o].length < 10) delete nieuw[o]; }
  return Object.keys(nieuw).length ? { ...r, O: nieuw } : null;
};
const zoekLijst = async (s, k, pagina) => {
  if (k.klasse === 'CC') { const r = await uec(s, k.start.slice(0, 4), s === 'mtb' && /DHI|downhill/i.test(k.naam), pagina); return r && koppel(s, r); }
  let fout;   // lukt de ene bron niet, dan telt de andere
  for (const bron of [/^(CDM|CDN|CM|JO)$/.test(k.klasse) && (() => chronorace(s, k.start, k.eind)), s === 'cross' && (() => k.klasse === 'CN' ? (k.land === 'BEL' ? belgie(k) : k.land === 'NED' ? nederland(k, pagina) : null) : organisator(k))]) if (bron) try { const r = await bron(), l = r && koppel(s, r); if (l) return l; } catch (e) { fout = e; }
  if (fout) throw fout; return null;
};

if (process.argv[2] === 'nk') { const k = JSON.parse(readFileSync('disciplines/kalender.json', 'utf8')).cross.find(x => x.klasse === 'CN' && x.land === 'NED'); console.log(k && (await zoekLijst('cross', k, true))); process.exit(); }   // kijken wat er nu op de NK-lijst staat
if (process.argv[2] === 'test') {
  const { laadDiscipline, voorspel, metLijst, opLijst } = await import('./disciplinemodel.mjs'), { reeks, naam } = await import('./disciplinenamen.mjs'), EKS = { cross: 282, mtb: 277, dhi: 290 };
  await Promise.all(['cross', 'mtb'].map(async s => {
    const D = laadDiscipline(s, w => reeks(s, w)), W = D.W.filter(w => /^(CDM|CC)$/.test(w.klasse) && w.datum >= '2026-01-15'), T = new Map(); for (const w of W) { const k = w.id + (s === 'cross' ? w.datum : ''); if (!T.has(k)) T.set(k, []); T.get(k).push(w); }
    const tel = { n: 0, met: [0, 0], zonder: [0, 0], goed: 0, start: 0, namen: 0 }, regels = [];
    for (const O of T.values()) {
      const w = O[0], id = EKS[w.o === 'DHI' ? 'dhi' : s]; let r; if (w.klasse === 'CC' && !id) continue;
      try { r = await zoekLijst(s, { ...w, start: s === 'cross' ? w.datum : w.start, eind: s === 'cross' ? w.datum : w.eind, naam: w.o === 'DHI' ? 'DHI' : w.naam }, w.klasse === 'CC' ? `/en/event/${id}/x` : ''); } catch (e) { regels.push(`  ${naam(s, w)}: ${e.message}`); continue; }
      if (!r) { regels.push(`  ${naam(s, w)} ${w.datum}: geen lijst`); continue; }
      for (const w of O) {
        const l = r.O[w.o]; if (!l) { regels.push(`  ${naam(s, w)} ${w.o}: onderdeel niet op de lijst`); continue; }
        const q = { o: w.o, datum: w.datum, reeks: w.reeks, groep: w.groep, ek: w.klasse === 'CC', land: w.land }, z = voorspel(D, q).alle, al = opLijst(D, l), m = metLijst(D, q, r), S = new Set(al), g = w.veld.filter(x => S.has(x)).length;
        tel.n++; tel.goed += g; tel.start += w.veld.length; tel.namen += al.length; for (const [x, t] of [[m, tel.met], [z, tel.zonder]]) { const p = x.findIndex(y => y.id === w.top[0]); t[0] += p === 0; t[1] += p >= 0 && p < 5; }
        regels.push(`  ${naam(s, w)} ${w.datum} ${w.o}: ${g} van ${w.veld.length} starters, lijst ${al.length}`);
      }
    }
    console.log(`${s}: ${tel.n} wedstrijden, ${tel.goed} van ${tel.start} starters op de lijst (${tel.namen} namen). Favoriet won / winnares in top 5: met lijst ${tel.met.join(' / ')}, zonder ${tel.zonder.join(' / ')}\n${regels.join('\n')}`);
  })); process.exit();
}

const OUD = existsSync(BESTAND) ? JSON.parse(readFileSync(BESTAND, 'utf8')) : {}, KAL = JSON.parse(readFileSync('disciplines/kalender.json', 'utf8')), uit = {}, fout = []; let gezien = 0;
for (const [k, v] of Object.entries(OUD)) if (v.eind >= plus(vandaag, -7)) uit[k] = v;
await Promise.all(Object.entries(KAL).map(async ([s, l]) => {
  for (const k of l.filter(k => k.eind >= vandaag && k.start <= plus(vandaag, DAGEN) && (/^(CDM|CDN|CM|JO|CC)$/.test(k.klasse) || s === 'cross' && (k.klasse === 'CN' || SITES.some(([past]) => past(k)))))) {
    const sleutel = `${s} ${k.start} ${k.naam}`; gezien++;
    try { const r = await zoekLijst(s, k); if (!r) { console.log(`${sleutel}: nog geen lijst`); continue; } const v = { op: vandaag, eind: k.eind, ...r }, had = uit[sleutel]; uit[sleutel] = had && JSON.stringify({ ...had, op: 0 }) === JSON.stringify({ ...v, op: 0 }) ? had : v; console.log(`${sleutel}: ${Object.entries(r.O).map(([o, l]) => o + ' ' + l.length).join(', ')}`); } catch (e) { fout.push(`${sleutel}: ${e.message}`); }
  }
}));
const nieuw = JSON.stringify(Object.fromEntries(Object.entries(uit).sort()), null, 1) + '\n'; if (!existsSync(BESTAND) || readFileSync(BESTAND, 'utf8') !== nieuw) writeFileSync(BESTAND, nieuw);
if (fout.length) console.log('::warning::Startlijsten: ' + fout.join('; '));
console.log(`${gezien} wedstrijden bekeken, ${Object.keys(uit).length} lijsten bewaard`);
