// Zoekt van welke WorldTour-koersen de route van dit seizoen nog ontbreekt, en of die inmiddels ergens staat. Verandert niets.
//   node zoek-routes.mjs            overzicht, met "GEVONDEN" bij koersen waarvan Domestique nu een afstand geeft
//   node zoek-routes.mjs alles      ook de koersen waarvan de route er al in staat
//   node zoek-routes.mjs controle   kijkt of data.js en parcours.js kloppen; stopt met een fout als dat niet zo is
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const c = vm.createContext({ console }); c.window = c;
for (const f of ['weer', 'uitslagen', 'nieuw', 'finish', 'data', 'parcours']) vm.runInContext(readFileSync(f + '.js', 'utf8'), c);
const [DATA, PARCOURS] = vm.runInContext('[DATA, PARCOURS]', c);
const PAGINA = { tdu: 'tour-down-under-women', cadel: 'cadel-evans-road-race-women', uae: 'uae-tour-women', omloop: 'omloop-nieuwsblad-women', strade: 'strade-bianche-women', binda: 'trofeo-alfredo-binda', msr: 'sanremo-women', brugge: 'classic-brugge-de-panne-women', gw: 'gent-wevelgem-women', ddv: 'dwars-door-vlaanderen-women', rvv: 'ronde-van-vlaanderen-women', pr: 'paris-roubaix-femmes', amstel: 'amstel-gold-race-ladies-edition', fleche: 'la-fleche-wallonne-feminine', lbl: 'liege-bastogne-liege-femmes', burgos: 'vuelta-a-burgos-feminas', itzulia: 'itzulia-women', giro: 'giro-ditalia-women', cph: 'copenhagen-sprint-women', suisse: 'tour-de-suisse-women', tdf: 'tour-de-france-femmes', britain: 'tour-of-britain-women', lorient: 'classic-lorient-agglomeration', romandie: 'tour-de-romandie-feminin', vuelta: 'vuelta-espana-femenina', chong: 'tour-of-chongming-island' };
const jaar = DATA.kalender.map(k => k.start.slice(0, 4)).sort().pop(), vandaag = new Date().toISOString().slice(0, 10);
const dagen = k => Math.round((Date.parse(k.eind) - Date.parse(k.start)) / 864e5) + 1, lijst = DATA.kalender.filter(k => k.start.startsWith(jaar));
const klaar = k => String((PARCOURS[k.koers] || {}).jaar) === jaar && (dagen(k) === 1 || !!DATA.etappes[k.koers]);

if (process.argv[2] === 'controle') {
  const fout = [], TERREIN = ['sprint', 'heuvel', 'klim', 'kassei', 'tijdrit', 'ploegentijdrit'];
  const profiel = (wat, x) => {
    if (!x) return;
    for (const p of x.p || []) if (!['k', 'kk', 's', 'g'].includes(p[0]) || (p[2] && x.km && p[2] > x.km + 1)) fout.push(`${wat}: klim of strook "${p[1]}" klopt niet`);
    (x.h || []).forEach((h, i, l) => { if (i && h[0] <= l[i - 1][0]) fout.push(wat + ': hoogtelijn loopt niet op'); });
    if (x.h && x.km && Math.abs(x.h.at(-1)[0] - x.km) > 2) fout.push(wat + ': hoogtelijn eindigt niet bij de finish');
  };
  for (const k of lijst) {
    const P = PARCOURS[k.koers], E = DATA.etappes[k.koers], n = k.koers;
    if (!DATA.profiel[n]) fout.push(n + ': geen profiel');
    if (P && !P.bron) fout.push(n + ': geen bron');
    if (dagen(k) === 1) { profiel(n, P); if (P && String(P.jaar) === jaar && !(P.km > 60 && P.km < 200)) fout.push(n + ': afstand klopt niet'); continue; }
    if (!E) continue;
    if (!klaar(k)) fout.push(`${n}: etappes ingevuld, maar parcours.js staat nog op ${P && P.jaar}`);
    if (E.length !== dagen(k)) fout.push(`${n}: ${E.length} etappes, maar ${dagen(k)} dagen`);
    if (P && P.etappes && P.etappes.length !== E.length) fout.push(n + ': aantal etappes verschilt tussen data.js en parcours.js');
    E.forEach((e, i) => { if (e.length !== 4 || !e[0] || !TERREIN.includes(e[1]) || !(e[2] > 1 && e[2] < 200)) fout.push(`${n} etappe ${i + 1}: gegevens kloppen niet`); profiel(`${n} etappe ${i + 1}`, P && P.etappes && P.etappes[i]); if (P?.etappes?.[i]?.km && Math.abs(P.etappes[i].km - e[2]) > .5) fout.push(`${n} etappe ${i + 1}: afstand verschilt`); });
  }
  console.log(fout.length ? fout.join('\n') : 'Alles klopt'); process.exit(fout.length ? 1 : 0);
}

const tekst = async url => {
  const { stdout } = await promisify(execFile)('curl', ['-sfL', '-m', '25', '--retry', '2', '-A', 'Mozilla/5.0', url], { maxBuffer: 2e7 }).catch(e => { throw Error('curl ' + e.code); });
  return stdout.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&gt;/g, '>').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
};
const mist = lijst.filter(k => k.eind >= vandaag && (process.argv[2] === 'alles' || !klaar(k)));
const uit = await Promise.all(mist.map(async k => {
  const url = `https://www.domestiquecycling.com/en/cycling-races/${PAGINA[k.koers]}/${jaar}/${dagen(k) > 1 ? 'stage-profiles/' : ''}`;
  let stand, gevonden = 0;
  try {
    const t = await tekst(url), km = (t.match(/Race profile.{0,200}?Total distance ([\d.]+) km/) || [])[1];
    const rit = dagen(k) > 1 ? [...t.matchAll(/Stage (\d+) \d\d\.\d\d\.\d{4} ((?:(?!Stage \d).){3,90}?\([\d.]+ km\))/g)].map(m => m[1] + ': ' + m[2]) : [];
    gevonden = rit.length >= dagen(k) || (dagen(k) === 1 && km) ? 1 : 0;   // een ronde pas als alle etappes bekend zijn
    stand = !t.includes(jaar) ? 'PAGINA KLOPT NIET' : rit.length ? (gevonden ? '' : 'nog niet compleet, ') + rit.join(' | ') : gevonden ? km + ' km' : 'nog niets';
  } catch (e) { stand = 'PAGINA NIET TE LEZEN (' + e.message + ')'; }
  return { gevonden, koers: k.koers, naam: DATA.koersen[k.koers].naam, stand, url, r: `${gevonden ? 'GEVONDEN ' : ''}${k.koers} (${DATA.koersen[k.koers].naam}), over ${Math.round((Date.parse(k.start) - Date.parse(vandaag)) / 864e5)} dagen: ${stand}${gevonden ? '  ' + url : ''}` };
}));
if (process.env.BERICHTEN) writeFileSync(process.env.BERICHTEN, uit.filter(x => x.gevonden).map(x => JSON.stringify({ titel: `Route gevonden: ${x.naam} ${jaar} (${x.koers})`, tekst: `Domestique toont nu een route:\n\n${x.stand.split(' | ').join('\n')}\n\n${x.url}` }) + '\n').join(''));
console.log(uit.length ? uit.map(x => x.r).join('\n') : 'Alle routes staan erin');
console.log(`\n${uit.filter(x => x.gevonden).length} gevonden, ${uit.length} ontbreken`);
if (uit.length && uit.every(x => x.stand.startsWith('PAGINA'))) { console.log('::error::Geen enkele pagina te lezen'); process.exitCode = 1; }
