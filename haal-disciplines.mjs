// Haalt de grote vrouwenuitslagen van veldrijden, mountainbike, BMX racing en baan op bij UCI DataRide.
// Bewaart ze in disciplines/<naam>.json. Al bekende wedstrijden slaan we over, behalve die van de laatste tien dagen.
// Zelf draaien: node haal-disciplines.mjs [cross mtb bmx baan]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import * as U from './uci.mjs';
import { laad, register } from './haal-uitslagen.mjs';
const nu = Date.now(), lees = laad(), reg = register(lees('DATA'), lees('UCI')), UEC = c => /UEC|europ/i.test(c.CompetitionName), BENE = c => /^(NED|BEL)$/.test(c.CountryIsoCode3);
const GEEN = /junior|under ?23|u23|masters|challenge/i;
const SOORT = {
  cross: { d: 3, jaren: 6, wil: c => /^(C1|CDM|CM)$/.test(c.ClassCode) || c.ClassCode === 'CC' && UEC(c) || c.ClassCode === 'CN' && BENE(c), rit: r => /IND/.test(r.RaceTypeCode) && 'CX' },
  mtb: { d: 7, jaren: 6, wil: c => (/^(CDM|CM|JO|HC)$/.test(c.ClassCode) || c.ClassCode === 'CC' && UEC(c) || c.ClassCode === 'CN' && BENE(c)) && !(/XCM|marathon|elimin|XCE|pump|snow|enduro|EDR/i.test(c.CompetitionName) && !/XCO|XCC|DHI/i.test(c.CompetitionName)), rit: r => /^(XCO|XCC|DHI)$/.test(r.RaceTypeCode) && !/qualif|semi|seeding/i.test(r.RaceName) && r.RaceTypeCode },
  bmx: { d: 1, jaren: 6, wil: c => !GEEN.test(c.CompetitionName) && (/^(CDM|CM|JO|HC)$/.test(c.ClassCode) || c.ClassCode === 'CC' && UEC(c) || /^C?1$/.test(c.ClassCode) && UEC(c) || c.ClassCode === 'CN' && BENE(c)), rit: r => r.RaceTypeCode === 'BMX-IND' && 'BMX' },
  baan: { d: 9, jaren: 6, wil: c => !GEEN.test(c.CompetitionName) && (/^(CDM|CDN|CM|JO)$/.test(c.ClassCode) || c.ClassCode === 'CC' && UEC(c) || c.ClassCode === 'CN' && c.CountryIsoCode3 === 'NED'), rit: r => /^(SP|KE|KT|TS|IP|TP|SH|PR|EL|OM|MA)$/.test(r.RaceTypeCode) && r.RaceTypeCode }
};
const PLOEG = /^(TS|TP|MA)$/;   // hier rijden landen, geen losse rensters
// De UCI schrijft deze namen helemaal in hoofdletters, dus voor- en achternaam zijn niet te zien
const EIGEN = { 'STENBERG ANITA YVONNE': 'Anita Yvonne Stenberg', 'MIRA JUAREZ LAURA MARIA': 'Laura Maria Mira Juarez', 'BRAUßE Franziska': 'Franziska Brauße', 'NEIßL Marlena': 'Marlena Neißl', 'GAßNER Theresa': 'Theresa Gaßner', 'SÜßEMILCH Laura': 'Laura Süßemilch' };
const ruw = x => EIGEN[x.DisplayName.trim()] || reg.naam({ naam: x.DisplayName, geboren: geb(x) }) || U.ALIAS[U.mooi(x.DisplayName)] || U.mooi(x.DisplayName).replace(/\bMc([a-z])/g, (_, l) => 'Mc' + l.toUpperCase());
const geb = x => x.BirthDate ? +U.dag(x.BirthDate).slice(0, 4) : 0, naam = x => { const n = ruw(x); return n === n.toUpperCase() ? U.mooi(n) : n; };
// "0:20:55", "35.351" of 30'06.33" naar seconden
const sec = s => { s = String(s || '').trim().replace(/["”+]/g, '').replace("'", ':'); return /^\d+(:\d+)*([.,]\d+)?$/.test(s) && /[:.,]/.test(s) ? s.replace(',', '.').split(':').reduce((a, b) => a * 60 + +b, 0) : null; };
const hoofd = l => l.find(e => /general/i.test(e.EventName || '')) || l[0], uitval = x => (x.Irm || '').trim().toUpperCase();

async function haal(soort) {
  const S = SOORT[soort], pad = `disciplines/${soort}.json`, oud = existsSync(pad) ? JSON.parse(readFileSync(pad, 'utf8')) : { gezien: [], namen: [], wedstrijden: [] };
  const namen = oud.namen, nr = new Map(namen.map((x, i) => [x[0], i])), id = (n, land, g) => { if (!nr.has(n)) { nr.set(n, namen.length); namen.push([n, land, g]); } return nr.get(n); };
  const gezien = new Set(oud.gezien), bekend = new Map(); for (const w of oud.wedstrijden) { if (!bekend.has(w.id)) bekend.set(w.id, []); bekend.get(w.id).push(w); }
  const seizoenen = (await U.seizoenen(S.d)).sort((a, b) => b.Year - a.Year).slice(0, S.jaren), uit = [];
  for (const s of seizoenen) for (const c of (await U.koersen(s.Id, 0, S.d)).filter(S.wil)) {
    const start = U.dag(c.StartDate), eind = U.dag(c.EndDate);
    if (start > U.dag(String(nu))) continue;
    if (gezien.has(c.CompetitionId) && nu - Date.parse(eind) > 10 * 864e5) { uit.push(...bekend.get(c.CompetitionId) || []); continue; }
    try {
      const nieuw = [];
      for (const r of await U.ritten(c.CompetitionId, S.d)) {
        const o = r.CategoryCode === 'Women Elite' && S.rit(r); if (!o) continue;
        const e = hoofd(await U.onderdelen(r.Id, S.d)); if (!e) continue;
        const R = (await U.uitslag(e.EventId, S.d)).sort((a, b) => a.SortOrder - b.SortOrder), top = [], leden = [], af = [], t = [];
        for (const x of R) {
          if (!(x.DisplayName || '').trim()) continue;
          const land = (x.NationName || x.IndividualCountryName || '').trim();
          if (PLOEG.test(o)) {   // alleen de eerste renster van een ploeg heeft een plek
            if (uitval(x)) continue;
            const k = land || '?', i = leden.length - 1, v = i >= 0 && namen[top[i]][1];
            if (x.RankNumber && !(o === 'MA' && v === k)) { const p = id(k, k, 0); if (top.includes(p)) continue; top.push(p); leden.push([naam(x)]); } else if (i >= 0 && v === k) leden[i].push(naam(x));
            continue;
          }
          const u = uitval(x); if (u === 'DNS') continue;
          const n = id(naam(x), land, geb(x)); if (top.includes(n) || af.includes(n)) continue;
          if (u || !x.RankNumber) { af.push(n); continue; }
          top.push(n); t.push(String(x.ResultValue || '').trim().startsWith('+') ? (t.length ? t[0] + sec(x.ResultValue) : null) : sec(x.ResultValue));
        }
        if (top.length < 3) continue;
        // Alleen tijden die netjes oplopen bewaren. Bij BMX zijn alleen die van de finale te vergelijken.
        let k = 0; while (k < t.length && k < (o === 'BMX' ? 8 : 60) && t[k] !== null && (!k || t[k] >= t[k - 1] && t[k] - t[0] < (o === 'BMX' ? 30 : 1500))) k++;
        const tijd = k > 2 && !(t[1] - t[0] > 600) ? t.slice(0, k).map(x => +(x - t[0]).toFixed(/DHI|BMX/.test(o) ? 3 : 0)) : 0;
        nieuw.push({ id: c.CompetitionId, o, s: s.Year, start, eind, datum: U.dag(r.EndDate), naam: c.CompetitionName.trim(), klasse: c.ClassCode, land: c.CountryIsoCode3 || '', plaats: (r.Venue || r.StartLocation || '').trim(), top, af, tijd, ...(leden.length ? { leden: leden.slice(0, 3) } : {}) });
      }
      uit.push(...nieuw.length ? nieuw : bekend.get(c.CompetitionId) || []); gezien.add(c.CompetitionId);
    } catch (e) { console.log('Overgeslagen:', c.CompetitionName, '-', e.message); uit.push(...bekend.get(c.CompetitionId) || []); }
  }
  if (!uit.length || uit.length < oud.wedstrijden.length * .8) throw Error(soort + ' lijkt onvolledig: ' + uit.length);
  uit.sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.id - b.id || (a.o < b.o ? -1 : 1));
  const tekst = `{"gezien":${JSON.stringify([...gezien].sort((a, b) => a - b))},\n"namen":${JSON.stringify(namen)},\n"wedstrijden":[\n${uit.map(x => JSON.stringify(x)).join(',\n')}\n]}\n`;
  if (!existsSync(pad) || readFileSync(pad, 'utf8') !== tekst) writeFileSync(pad, tekst);
  console.log(soort, uit.length, 'uitslagen, laatste', uit.at(-1).datum);
}
let fout = 0;
for (const s of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SOORT)) try { await haal(s); } catch (e) { fout++; console.log('::warning::' + s + ' niet bijgewerkt: ' + e.message); }
if (fout === 4) process.exit(1);
