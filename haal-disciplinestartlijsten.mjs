// Haalt de inschrijflijsten op van veldrijden, mountainbike, BMX en baan, en zet ze in disciplines/startlijsten.json.
//   node haal-disciplinestartlijsten.mjs         ophalen voor wedstrijden in de komende twee weken
//   node haal-disciplinestartlijsten.mjs test    vergelijkt oude lijsten met wie er echt startte, en kijkt of de voorspelling er beter van wordt
// Bronnen: ChronoRace (tijdwaarneming van de UCI: Wereldbekers, soms een WK) en de Europese bond UEC (EK's). Leest pdf's, dus heeft pdftotext nodig (poppler-utils).
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zoeker } from './startnamen.mjs';
const DAGEN = 14, CR = 'https://chronorace.blob.core.windows.net/webresources/', API = 'https://prod.chronorace.be/api/results/uci/dh/cms/', UEC = 'https://www.uec.ch', BESTAND = 'disciplines/startlijsten.json';
const doe = promisify(execFile), map = mkdtempSync(join(tmpdir(), 'start-')), plus = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10), vandaag = new Date().toISOString().slice(0, 10);
process.on('exit', () => rmSync(map, { recursive: true, force: true }));
// null = bestaat (nog) niet; een andere storing geeft een fout
async function haal(url, bestand) {
  const { stdout } = await doe('curl', ['-sL', '-m', '40', '--retry', '2', '-A', 'koersvrouw-startlijsten/1.0', '-w', '\n%{http_code}', ...(bestand ? ['-o', bestand] : []), url], { maxBuffer: 2e7 }).catch(e => { throw Error('curl ' + e.code); });
  const k = stdout.lastIndexOf('\n'), code = stdout.slice(k + 1); if (code === '404') return null; if (code !== '200') throw Error(`${new URL(url).host} gaf ${code}`); return bestand || stdout.slice(0, k);
}
let nr = 0;
async function bladen(url) { const f = await haal(url, join(map, nr++ + '.pdf')); return f && (await doe('pdftotext', ['-raw', f, '-'], { maxBuffer: 2e7 })).stdout.split('\f'); }
// Namen staan er als ACHTERNAAM Voornaam. Een S- ervoor betekent reserve
function namen(tekst) {
  const uit = new Set();
  for (const r of tekst.split('\n')) for (const m of r.matchAll(/((?:\p{Lu}[\p{Lu}\p{M}'’.ß-]*\p{Lu}[ -])+)((?:\p{Lu}\p{Ll}[\p{L}\p{M}'’-]*[ -]?)+)/gu)) if (!/S-\s*\d+\s*(\*\s*)?$/.test(r.slice(0, m.index))) uit.add(m[2].trim() + ' ' + m[1].trim());
  return [...uit];
}
async function chronorace(s, start, eind) {
  const soort = { cross: 'cro', mtb: 'mtb', bmx: 'bmx' }[s]; if (!soort) return null;
  // Een mountainbikeweekend begint bij ChronoRace soms een paar dagen eerder. Bij veldrijden en BMX hoort de datum precies te kloppen
  for (let d = plus(start, s === 'mtb' ? -2 : 0); d <= (s === 'mtb' ? eind : start); d = plus(d, 1)) {
    const c = d.replace(/-/g, '') + '_' + soort, O = {};
    if (s === 'bmx') {
      const t = await haal(API + c), j = t && JSON.parse(t); if (!j) continue;
      // Liefst de inschrijvingen; ontbreken die, dan de startlijst van de eerste ronde, waarin iedereen rijdt
      const links = [], ronde = []; (function loop(x, v) { if (x.Link && v && /^Entry list/i.test(x.DisplayName)) links.push(x.Link); if (x.Link && v && /^Start List/i.test(x.DisplayName) && /_r1_/.test(x.Link)) ronde.push(x.Link); for (const k of x.Childs || []) loop(k, v || x.DisplayName === 'Women Elite'); })(j, false);
      const url = links[0] || ronde[0]; if (!url) continue; const b = await bladen(url); if (b) O.BMX = namen(b.join('\n')); if (O.BMX) return { bron: 'ChronoRace', url, O }; continue;
    }
    const url = `${CR}${c}/entrylist.pdf`, b = await bladen(url); if (!b) continue;
    for (const p of b) { if (!/^(Start time.*)?\s*Women Elite\s*$/m.test(p)) continue; const o = s === 'cross' ? 'CX' : /SHORT TRACK/.test(p) ? 'XCC' : /OLYMPIC/.test(p) ? 'XCO' : /DOWNHILL/.test(p) ? 'DHI' : ''; if (o) O[o] = [...new Set([...(O[o] || []), ...namen(p)])]; }
    if (Object.keys(O).length) return { bron: 'ChronoRace', url, O };
  }
  return null;
}
const EK = { cross: ['cyclocross', /cyclo-cross-european/], mtb: ['MTB', /mountain-bike-european|mtb-european/], dhi: ['MTB', /downhill-european/], bmx: ['BMX', /bmx-racing-european/], baan: ['track', /track-elite-european/] };
async function uec(s, jaar, dhi, pagina) {
  const [lijst, re] = EK[dhi ? 'dhi' : s], t = pagina ? '' : await haal(`${UEC}/en/${lijst}`), p = pagina || ((t || '').match(/href="(\/en\/event\/\d+\/[^"]*)"/g) || []).map(x => x.slice(6, -1)).find(x => re.test(x) && x.includes(`/${jaar}-`)); if (!p) return null;
  const h = await haal(UEC + p); if (!h) return null;
  const pdf = [...new Set([...h.matchAll(/href="([^"]*\.pdf)"/g)].map(m => m[1].replace(/^http:/, 'https:').replace(/ /g, '%20')))], naam = x => decodeURIComponent(x.split('/').pop()).toLowerCase();
  // Eerst een lijst met alleen de vrouwen, anders het blok 'Women elite' uit een lijst met alles
  const vrouw = pdf.find(x => /entry/.test(naam(x)) && /wom|_we\b/.test(naam(x)) && !/jun|u23|23|park|flat/.test(naam(x))), alles = pdf.find(x => /^startlist_uec|entry.*(elite|agonisti)/.test(naam(x)) && !/men|master/.test(naam(x)));
  const gok = s === 'baan' && pdf.filter(x => /\/resources\/.*\/track%20elite\//.test(x)).map(x => x.slice(0, x.search(/track%20elite\//) + 14) + 'entry_wom.pdf')[0];
  for (const url of [vrouw, alles, gok].filter(Boolean)) {
    const b = await bladen(url).catch(() => null); if (!b) continue; let tekst = b.join('\n');
    if (url === alles && url !== vrouw) { const r = tekst.split('\n'), i = r.findIndex(x => /^\s*(WOMEN ELITE|ELITE WOMEN|ELITE F|WOMEN)\s*$/i.test(x)); if (i < 0) continue; const kop = /^\s*((WO)?MEN|U\d\d|JUNIOR|ELITE|MASTER)\b[A-Z0-9 ]*$/, e = r.findIndex((x, k) => k > i && kop.test(x) && x.trim() !== r[i].trim()); tekst = r.slice(i + 1, e < 0 ? undefined : e).join('\n'); }
    const n = namen(tekst); if (n.length > 5) return { bron: 'UEC', url, O: { [dhi ? 'DHI' : { cross: 'CX', mtb: 'XCO', bmx: 'BMX', baan: '*' }[s]]: n } };
  }
  return null;
}
const ZOEK = {}, koppel = (s, r) => {
  if (!ZOEK[s]) { const D = JSON.parse(readFileSync(`disciplines/${s}.json`, 'utf8')), t = new Map(); for (const w of D.wedstrijden) for (const i of [...w.top, ...w.af]) { const n = D.namen[i][0]; if (n.length > 3) t.set(n, (t.get(n) || 0) + 1); for (const l of w.leden || []) for (const m of l) t.set(m, (t.get(m) || 0) + 1); } ZOEK[s] = zoeker(t); }
  const nieuw = {}; for (const [o, l] of Object.entries(r.O)) { nieuw[o] = [...new Set(l.map(n => ZOEK[s]([n]) || n.replace(/(\p{Lu})([\p{Lu}]+)/gu, (_, a, b) => a + b.toLowerCase())))]; if (nieuw[o].length < 10) delete nieuw[o]; }
  return Object.keys(nieuw).length ? { ...r, O: nieuw } : null;
};
const zoekLijst = async (s, k, pagina) => { const r = k.klasse === 'CC' ? await uec(s, k.start.slice(0, 4), s === 'mtb' && /DHI|downhill/i.test(k.naam), pagina) : /^(CDM|CDN|CM|JO)$/.test(k.klasse) ? await chronorace(s, k.start, k.eind) : null; return r && koppel(s, r); };

if (process.argv[2] === 'test') {
  const { laadDiscipline, voorspel, metLijst, opLijst } = await import('./disciplinemodel.mjs'), { reeks, naam } = await import('./disciplinenamen.mjs'), EKS = { cross: 282, mtb: 277, dhi: 290, baan: 268 };
  await Promise.all(['cross', 'mtb', 'bmx', 'baan'].map(async s => {
    const D = laadDiscipline(s, w => reeks(s, w)), W = D.W.filter(w => /^(CDM|CC)$/.test(w.klasse) && w.datum >= '2026-01-15'), T = new Map(); for (const w of W) { const k = w.id + (s === 'cross' ? w.datum : ''); if (!T.has(k)) T.set(k, []); T.get(k).push(w); }
    const tel = { n: 0, met: [0, 0], zonder: [0, 0], goed: 0, start: 0, namen: 0 }, regels = [];
    for (const O of T.values()) {
      const w = O[0], id = EKS[w.o === 'DHI' ? 'dhi' : s]; let r; if (w.klasse === 'CC' && !id) continue;
      try { r = await zoekLijst(s, { ...w, start: s === 'cross' ? w.datum : w.start, eind: s === 'cross' ? w.datum : w.eind, naam: w.o === 'DHI' ? 'DHI' : w.naam }, w.klasse === 'CC' ? `/en/event/${id}/x` : ''); } catch (e) { regels.push(`  ${naam(s, w)}: ${e.message}`); continue; }
      if (!r) { regels.push(`  ${naam(s, w)} ${w.datum}: geen lijst`); continue; }
      for (const w of O) {
        const l = r.O[w.o] || r.O['*']; if (!l) { regels.push(`  ${naam(s, w)} ${w.o}: onderdeel niet op de lijst`); continue; }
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
  for (const k of l.filter(k => k.eind >= vandaag && k.start <= plus(vandaag, DAGEN) && /^(CDM|CDN|CM|JO|CC)$/.test(k.klasse))) {
    const sleutel = `${s} ${k.start} ${k.naam}`; gezien++;
    try { const r = await zoekLijst(s, k); if (!r) { console.log(`${sleutel}: nog geen lijst`); continue; } const v = { op: vandaag, eind: k.eind, ...r }, had = uit[sleutel]; uit[sleutel] = had && JSON.stringify({ ...had, op: 0 }) === JSON.stringify({ ...v, op: 0 }) ? had : v; console.log(`${sleutel}: ${Object.entries(r.O).map(([o, l]) => o + ' ' + l.length).join(', ')}`); } catch (e) { fout.push(`${sleutel}: ${e.message}`); }
  }
}));
const nieuw = JSON.stringify(Object.fromEntries(Object.entries(uit).sort()), null, 1) + '\n'; if (!existsSync(BESTAND) || readFileSync(BESTAND, 'utf8') !== nieuw) writeFileSync(BESTAND, nieuw);
if (fout.length) console.log('::warning::Startlijsten: ' + fout.join('; '));
console.log(`${gezien} wedstrijden bekeken, ${Object.keys(uit).length} lijsten bewaard`);
