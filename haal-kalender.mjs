// Haalt alle vrouwenkoersen van dit seizoen op, met datum en klasse, en zet ze in kalender.js. Bron: Domestique.
// Lukt dat niet, dan blijft de vorige kalender staan. De WorldTour-koersen zelf komen uit data.js.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
const c = vm.createContext({ console }); c.window = c;
for (const f of ['weer', 'uitslagen', 'nieuw', 'finish', 'data']) vm.runInContext(readFileSync(f + '.js', 'utf8'), c);
const DATA = vm.runInContext('DATA', c), jaar = DATA.kalender.map(k => k.start.slice(0, 4)).sort().pop();
// Kampioenschappen staan niet bij Domestique. Bron: UCI en UEC
const TITELS = { 2027: [['2027-09-01', '2027-09-01', 'WK, tijdrit', 'WK'], ['2027-09-05', '2027-09-05', 'WK, wegrit', 'WK'], ['2027-09-28', '2027-10-03', 'EK in Denemarken', 'EK']] };
const html = execFileSync('curl', ['-sfL', '--compressed', '-m', '40', '--retry', '2', '-A', 'Mozilla/5.0', 'https://www.domestiquecycling.com/en/cycling-races/'], { maxBuffer: 2e7 }).toString();
const schoon = s => s.replace(/<[^>]+>/g, '').replace(/&#0?39;|&rsquo;/g, "'").replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/\s+/g, ' ').trim();
const iso = s => s.split('.').reverse().join('-'), rijen = [];
for (const [, r] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
  const t = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => schoon(m[1])), d = (t[0] || '').match(/\d\d\.\d\d\.\d{4}/g);
  if (d && t[2] === 'Women' && d[0].endsWith(jaar) && /^[12]\.(WWT|Pro|1|2)$/.test(t[3])) rijen.push([iso(d[0]), iso(d[1] || d[0]), t[1], t[3]]);
}
if (rijen.length < 90) throw Error('Kalender lijkt onvolledig: ' + rijen.length + ' koersen');
// Zelfde koers in onze uitslagen zoeken: naam lijkt genoeg en de datum ligt in de buurt van vorig jaar
const plat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), LEEG = new Set('de la le the of van der den du des del d l dames femmes femenina feminas feminin feminine femminile women woman womens s ladies donne vrouwen elite race tour gp grand prix grote prijs classic trofeo international internationale int en and pb'.split(' '));
const woorden = s => new Set(plat(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w && !LEEG.has(w) && !/^20\d\d$/.test(w)));
const lijkt = (a, b) => { const A = woorden(a), B = woorden(b), n = [...A].filter(x => B.has(x)).length; return n ? n / Math.min(A.size, B.size) + n / 100 : 0; };
// Burgos: de UCI houdt 6 t/m 10 mei aan, Domestique 9 mei
const vrij = new Set(DATA.overig), uit = [], anders = [];
for (const r of rijen.filter(r => /WWT/.test(r[3]))) if (!/Burgos/.test(r[2]) && !DATA.kalender.some(k => k.start === r[0] && k.eind === r[1])) anders.push(r.slice(0, 3).join(' '));
for (const r of rijen.filter(r => !/WWT/.test(r[3]))) {
  const ver = k => { const d = Math.abs(Date.parse(k.start) - Date.parse(r[0])) / 864e5; return Math.min(d, Math.abs(d - 364)); };   // al gereden dit jaar? Dan staat onze schatting op volgend jaar
  const k = [...vrij].map(k => ({ k, s: lijkt(r[2], DATA.koersen[k.koers].naam), v: ver(k) })).filter(x => x.s >= .66 && x.v <= 45 || x.s >= 1 && x.v <= 200).sort((a, b) => b.s - a.s || a.v - b.v)[0];
  if (k) vrij.delete(k.k); uit.push(k ? [...r, k.k.koers] : r);
}
for (const t of TITELS[jaar] || []) uit.push(t);
uit.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[2].localeCompare(b[2]));
const nieuw = '// Gemaakt door haal-kalender.mjs. Koersen onder de WorldTour: begin, eind, naam, klasse, en de koers in onze uitslagen als die bekend is.\nvar KALENDER = { jaar: "' + jaar + '", koersen: [\n' + uit.map(x => JSON.stringify(x)).join(',\n') + '\n] };\n';
if (!existsSync('kalender.js') || readFileSync('kalender.js', 'utf8') !== nieuw) writeFileSync('kalender.js', nieuw);
console.log(uit.length, 'koersen onder de WorldTour,', uit.filter(x => x[4]).length, 'gekoppeld'); if (anders.length) console.log('::warning::WorldTour-datum wijkt af van data.js: ' + anders.join('; '));
if (process.env.TOON) { for (const x of uit) if (x[4]) { const k = DATA.overig.find(k => k.koers === x[4]); console.log(x[0], x[2], '=>', DATA.koersen[x[4]].naam, k.start); } console.log('OVER', [...vrij].map(k => DATA.koersen[k.koers].naam + ' ' + k.start).join(' | ')); }
