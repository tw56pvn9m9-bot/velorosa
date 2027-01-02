// Stelt het model voor één discipline af op eerdere seizoenen en laat zien hoe het op het laatste seizoen scoort.
// node stel-disciplines-af.mjs cross|mtb|bmx|baan [test]   (met "test" alleen de score tonen, zonder opnieuw af te stellen)
import { readFileSync, writeFileSync } from 'node:fs';
import { laadDiscipline, terugtest } from './disciplinemodel.mjs';
import { reeks } from './disciplinenamen.mjs';
const [soort, alleenTest] = process.argv.slice(2), D = laadDiscipline(soort, w => reeks(soort, w)), J = [...new Set(D.W.map(w => w.s))].sort(), laatste = soort === 'cross' ? J.at(-1) : 2026;
const groot = w => w.groep !== 'klein' || soort === 'cross' && /superprestige|x[²2]o/i.test(w.naam), stel = w => groot(w) && w.s < laatste && w.s >= laatste - 3, test = w => groot(w) && w.s === laatste;
const R = {
  halfwaarde: [45, 70, 100, 140, 200, 300, 450], zelfde: [1, 1.5, 2, 3, 5], scherpte: [1, 1.3, 1.6, 1.9, 2.2, 2.6, 3], basis: [.1, .25, .5, 1, 2], verrassing: [.02, .05, .1, .15, .2], kamp: [.3, .6, 1, 1.5], klein: [.05, .15, .3, .5, .8], anders: [.05, .2, .4, .6, .8], vorm: [0, .2, .4, .7, 1], vormtijd: [20, 40]
};
const toon = (t, x) => console.log(soort, t, `n=${x.n} topfavoriet wint ${x.eerste} (${Math.round(100 * x.eerste / x.n)}%), winnares in top 5 ${x.vijf} (${Math.round(100 * x.vijf / x.n)}%), podium in top 10 ${x.podium}/${3 * x.n}, verlies ${x.verlies.toFixed(3)}, gokken ${x.gok.toFixed(1)}`);
let P = { ...D.P };
if (!alleenTest) {
  let best = terugtest(D, stel, P).verlies; const t0 = Date.now();
  for (let ronde = 0; ronde < 2; ronde++) { const was = best; for (const k in R) for (const v of R[k]) { if (v === P[k] || Date.now() - t0 > 100000) continue; D.bewaard.clear(); const x = terugtest(D, stel, { ...P, [k]: v }).verlies; if (x < best - .001) { best = x; P = { ...P, [k]: v }; } } if (was - best < .003) break; }
  const meeStart = {}; for (const mee of [0, .5, 1, 1.5]) meeStart[mee] = terugtest(D, stel, { ...P, mee }, false).verlies;
  P.mee = +Object.entries(meeStart).sort((a, b) => a[1] - b[1])[0][0];
  writeFileSync(`disciplines/.af-${soort}.json`, JSON.stringify(P)); console.log(soort, JSON.stringify(P), 'mee', JSON.stringify(meeStart));
  toon('afgesteld op', terugtest(D, stel, P));
}
toon(`TEST ${laatste} met startlijst`, terugtest(D, test, P)); toon(`TEST ${laatste} zonder startlijst`, terugtest(D, test, P, false));
