// Eenmalig: zoekt bij de UCI op hoeveel rensters elke koers uitreden (finish.js). Nieuwe uitslagen krijgen dit getal meteen mee.
import { writeFileSync } from 'node:fs';
import * as U from './uci.mjs';
import { laad, context, koersRijen, rijSleutel } from './haal-uitslagen.mjs';
const js = laad(), DATA = js('DATA'), UCI = js('UCI'), ctx = context(DATA, UCI), uit = {}, werk = [], mis = [];
const nodig = new Map(DATA.uitslagen.filter(u => u.datum > '2021-08' && /^(wwt|pro|top)$/.test(u.niveau)).map(u => [rijSleutel([u.koers, u.datum, u.niveau, 0, 0, 0, 0, u.etappe]), u]));
for (const s of (await U.seizoenen()).filter(s => s.Year >= 2021)) for (const c of await U.koersen(s.Id, 23)) if (/WWT|Pro|^(CM|JO)$/.test(c.ClassCode) || (c.ClassCode === 'CC' && /^UEC/i.test(c.CompetitionName))) werk.push(c);
await Promise.all([0, 1, 2, 3].map(async () => { while (werk.length) { const c = werk.pop();
  try { for (const { rij } of await koersRijen(c, 23, ctx, U, (c, cat, d, r) => r.RaceCode !== 'S' && !/^(Stage|Prologue)/i.test(r.RaceName))) {
    // Heette de koers toen anders? Dan herkennen we haar aan dag, niveau en winnares
    let k = rijSleutel(rij), u = nodig.get(k); if (!u) [k, u] = [...nodig].find(([, v]) => v.datum === rij[1] && v.niveau === rij[2] && v.podium[0] === rij[4][0]) || []; if (!u) continue;
    // Dezelfde naam kan dubbel in de lijst staan; de app bewaart haar dan één keer
    const alle = [...rij[4], ...rij[5]], n = [...new Set(alle)], f = new Set(alle.slice(0, rij[11])).size;
    if (n.length !== u.starters.length || n[0] !== u.starters[0] || n[f - 1] !== u.starters[f - 1] || n[f] !== u.starters[f]) { mis.push(k + ` ${n.length}/${u.starters.length} ${f} ${n[f - 1]}/${u.starters[f - 1]}`); continue; }
    uit[k] = f; } } catch (e) { mis.push(c.CompetitionName + ' ' + e.message); } } }));
writeFileSync('finish.js', '// Gemaakt door maak-finish.mjs: hoeveel rensters de koers uitreden. Niet met de hand aanpassen.\nvar FINISH = ' + JSON.stringify(uit).replace(/,"/g, ',\n"') + ';\n');
console.log(Object.keys(uit).length, 'van', nodig.size, '\nzonder:', [...nodig.keys()].filter(k => !uit[k]).join('; '), '\nmis:', mis.join('; '));
