// Haalt de komende vrouwenwedstrijden van veldrijden, mountainbike, BMX racing en baan uit de kalender van de UCI
// en zet ze in disciplines/kalender.json. Lukt een discipline niet, dan blijft de vorige kalender daarvan staan.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const doe = promisify(execFile), pad = 'disciplines/kalender.json', oud = existsSync(pad) ? JSON.parse(readFileSync(pad, 'utf8')) : {}, nieuw = {};
const BENE = x => /^(NED|BEL)$/.test(x.land), UEC = x => /UEC|europ/i.test(x.naam), GEEN = /junior|u23|under ?23|master|challenge|collegiate/i;
const S = {
  cross: ['CRO', { CDM: () => 1, CM: () => 1, CC: UEC, C1: BENE, C2: BENE, CN: BENE }],
  mtb: ['MTB', { CDM: x => /XCO|XCC|DHI/.test(x.naam), CM: x => /XCO|XCC|DHI/.test(x.naam), CC: x => UEC(x) && /XCO|XCC|DHI/.test(x.naam), CN: x => BENE(x) && !/XCM|DHI|marathon|enduro|XCE|XCC/i.test(x.naam) }],
  bmx: ['BMX', { CDM: () => 1, CM: () => 1, CC: UEC, CN: BENE }],
  baan: ['PIS', { CDM: () => 1, CM: () => 1, CC: UEC, CN: x => x.land === 'NED' }]
};
const MND = Object.fromEntries('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((m, i) => [m, String(i + 1).padStart(2, '0')]));
const iso = s => { const m = /(\d\d) (\w{3}) (\d{4})/.exec(s); return m && `${m[3]}-${MND[m[2]]}-${m[1]}`; };
async function klasse(code, k) {
  const { stdout } = await doe('curl', ['-sfL', '--compressed', '-m', '60', '--retry', '2', '-A', 'Mozilla/5.0', `https://www.uci.org/api/calendar/upcoming?discipline=${code}&raceCategory=WE&raceClass=${k}`], { maxBuffer: 2e7 }), uit = new Map();
  for (const m of JSON.parse(stdout).items) for (const d of m.items) for (const x of d.items) {
    const [a, b] = x.dates.split(' - '), eind = iso(b || a), start = b ? iso(/\d{4}/.test(a) ? a : a + ' ' + eind.slice(0, 4)) : eind;
    if (start && eind) uit.set(x.detailsLink?.url || x.name + start, { start, eind, naam: x.name.replace(/\s+/g, ' ').trim(), klasse: k, plaats: (x.venue || '').trim(), land: x.country });
  }
  return [...uit.values()];
}
await Promise.all(Object.entries(S).map(async ([s, [code, K]]) => {
  try {
    const l = []; for (const k in K) l.push(...(await klasse(code, k)).filter(x => !GEEN.test(x.naam) && K[k](x)));
    if (!l.length && (oud[s] || []).length > 3) throw Error('leeg');
    nieuw[s] = l.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : a.naam.localeCompare(b.naam));
  } catch (e) { console.log(`::warning::Kalender ${s} niet bijgewerkt: ${e.message.slice(0, 120)}`); nieuw[s] = oud[s] || []; }
}));
const tekst = '{' + Object.keys(S).map(s => `"${s}":[\n${nieuw[s].map(x => JSON.stringify(x)).join(',\n')}\n]`).join(',') + '}\n';
if (!existsSync(pad) || readFileSync(pad, 'utf8') !== tekst) writeFileSync(pad, tekst);
console.log(Object.keys(S).map(s => s + ' ' + nieuw[s].length).join(', '));
