// Draai na nieuwe uitslagen of een aanpassing van het model: node maak-analyses.mjs && node maak-sw.mjs
// Berekent vooraf wat het model per koers verwachtte, zodat de app op een telefoon snel blijft.
// Per koers: de tien favorieten (plek in de uitslag), hun kans in duizendsten, en de verwachte plek van wie telt.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const c = vm.createContext({ console }); c.window = c;
for (const f of ['weer', 'uitslagen', 'nieuw', 'finish', 'data', 'model']) vm.runInContext(readFileSync(f + '.js', 'utf8'), c);
const uit = vm.runInContext(`(() => { DATA.analyses = {}; const uit = {};
  for (const u of DATA.uitslagen) { const n = u.niveau || DATA.koersen[u.koers].niveau;
    if (u.datum < '2021-08' || !/^(wwt|etappe|pro|top)$/.test(n) || u.type === 'ploegentijdrit') continue;
    const a = Model.analyse(DATA, u), nr = new Map(u.starters.map((r, i) => [r, i])), k = [...a.kans];
    const e = u.starters.map(r => { const x = a.verwacht.get(r); return a.score.has(r) || x <= 25 ? x : 0; }); while (e.length && !e[e.length - 1]) e.pop();
    uit[Model.sleutel(u)] = [k.map(([r]) => nr.get(r) ?? -1), k.map(x => Math.round(x[1] * 1000)), e]; }
  return uit; })()`, c);
writeFileSync('analyses.js', '// Gemaakt door maak-analyses.mjs. Niet met de hand aanpassen.\nDATA.analyses = {\n' + Object.entries(uit).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n};\n');
console.log(Object.keys(uit).length, 'analyses');
