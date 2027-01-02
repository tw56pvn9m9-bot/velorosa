// Haalt de grote uitslagen van het veldrijden en de baan op bij UCI DataRide en bewaart ze in disciplines.json.
// Al bekende wedstrijden worden overgeslagen, behalve die van de laatste tien dagen. Zelf draaien: node haal-disciplines.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import * as U from './uci.mjs';
import { laad, register } from './haal-uitslagen.mjs';
const SEIZOENEN = 3, nu = Date.now(), lees = laad(), reg = register(lees('DATA'), lees('UCI'));
const oud = existsSync('disciplines.json') ? JSON.parse(readFileSync('disciplines.json', 'utf8')) : { cross: [], baan: [] };
// De UCI schrijft deze namen helemaal in hoofdletters
const EIGEN = { 'STENBERG ANITA YVONNE': 'Anita Yvonne Stenberg', 'MIRA JUAREZ LAURA MARIA': 'Laura Maria Mira Juarez', 'BRAUßE Franziska': 'Franziska Brauße' };
const net = n => EIGEN[n] || (n === n.toUpperCase() ? U.mooi(n) : n);
const naam = x => net(ruw(x));
const ruw = x => EIGEN[x.DisplayName.trim()] || reg.naam({ naam: x.DisplayName, geboren: x.BirthDate ? +U.dag(x.BirthDate).slice(0, 4) : 0 }) || U.ALIAS[U.mooi(x.DisplayName)] || U.mooi(x.DisplayName).replace(/\bMc([a-z])/g, (_, l) => 'Mc' + l.toUpperCase());
const hoofd = l => l.find(e => /general/i.test(e.EventName || '')) || l[0], goed = x => x.RankNumber && !(x.Irm || '').trim();
const wil = {
  cross: c => /^(C1|CDM|CM)$/.test(c.ClassCode) || c.ClassCode === 'CC' && /UEC|europ/i.test(c.CompetitionName) || c.ClassCode === 'CN' && /^(NED|BEL)$/.test(c.CountryIsoCode3),
  baan: c => !/junior|under ?23|u23/i.test(c.CompetitionName) && (/^(CDM|CDN|CM|JO)$/.test(c.ClassCode) || c.ClassCode === 'CC' && /UEC|europ/i.test(c.CompetitionName) || c.ClassCode === 'CN' && c.CountryIsoCode3 === 'NED')
};
async function cross(c, r) {
  const e = hoofd(await U.onderdelen(r.Id, 3)); if (!e) return;
  const R = await U.uitslag(e.EventId, 3), L = U.leesUitslag(R), op = R.filter(goed).sort((a, b) => a.RankNumber - b.RankNumber);
  if (op.length < 3) return;
  return { top: op.slice(0, 10).map(naam), tijd: L.tijden && L.tijden[1] < 600 ? L.tijden.slice(0, 10) : 0, n: R.filter(x => (x.Irm || '').trim().toUpperCase() !== 'DNS').length };
}
async function baan(c, r) {
  const e = hoofd(await U.onderdelen(r.Id, 9)); if (!e) return;
  const R = (await U.uitslag(e.EventId, 9)).sort((a, b) => a.SortOrder - b.SortOrder), rijen = [];
  // Bij ploegen staat de plek alleen bij de eerste renster, de rest volgt zonder nummer
  for (const x of R) {
    const v = rijen.at(-1); if ((x.Irm || '').trim()) { if (x.RankNumber) break; continue; }
    if (x.RankNumber && !(v && v.p === x.RankNumber && r.RaceTypeCode === 'MA')) { if (x.RankNumber > 3) break; rijen.push({ p: x.RankNumber, land: (x.TeamName || '').trim(), wie: [naam(x)] }); }
    else if (v) v.wie.push(naam(x));
  }
  return rijen.length ? { code: r.RaceTypeCode, top: rijen.map(x => [x.land, ...x.wie]) } : undefined;
}
const nieuw = {};
for (const [soort, d, maak] of [['cross', 3, cross], ['baan', 9, baan]]) {
  const S = (await U.seizoenen(d)).sort((a, b) => b.Year - a.Year).slice(0, SEIZOENEN), lijst = [], bekend = new Map(oud[soort].map(x => [x.id, x]));
  for (const s of S) for (const c of (await U.koersen(s.Id, 0, d)).filter(wil[soort])) {
    const start = U.dag(c.StartDate), eind = U.dag(c.EndDate), had = bekend.get(c.CompetitionId);
    if (had && nu - Date.parse(eind) > 10 * 864e5) { lijst.push(had); continue; }
    const rit = (await U.ritten(c.CompetitionId, d)).filter(r => r.CategoryCode === 'Women Elite'), basis = { id: c.CompetitionId, seizoen: s.Year, start, eind, naam: c.CompetitionName.trim(), klasse: c.ClassCode, land: c.CountryIsoCode3 || '' };
    if (soort === 'cross') { const r = rit.find(r => /IND/.test(r.RaceTypeCode)), u = r && await maak(c, r); if (u) lijst.push({ ...basis, start: U.dag(r.EndDate), eind: U.dag(r.EndDate), ...u }); else if (had) lijst.push(had); }
    else { const o = []; for (const r of rit) { const u = await maak(c, r); if (u) o.push(u); } if (o.length) lijst.push({ ...basis, onderdelen: o }); else if (had) lijst.push(had); }
  }
  if (lijst.length < oud[soort].length * .8 || !lijst.length) throw Error(soort + ' lijkt onvolledig: ' + lijst.length);
  nieuw[soort] = lijst.sort((a, b) => a.start < b.start ? 1 : a.start > b.start ? -1 : a.id - b.id);
  console.log(soort, lijst.length, 'wedstrijden, laatste', nieuw[soort][0].start);
}
const tekst = '{' + Object.entries(nieuw).map(([k, l]) => `"${k}":[\n${l.map(x => JSON.stringify(x)).join(',\n')}\n]`).join(',') + '}\n';
if (!existsSync('disciplines.json') || readFileSync('disciplines.json', 'utf8') !== tekst) writeFileSync('disciplines.json', tekst);
