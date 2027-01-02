// Maakt de Engelse versie van de site in en/. Draai na maak-site.mjs en voor maak-sw.mjs.
// Werkwijze: een kopie van de bouwbestanden in een tijdelijke map, met de teksten uit engels.txt erin, en die dan gewoon draaien.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, readdirSync, copyFileSync, cpSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Engelse namen van koersen, kampioenschappen en klassen, en rangtelwoorden
const HULP = `var ORD = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
var ENG = s => [[/^Ronde van Vlaanderen/, 'Tour of Flanders'], [/^Milaan-San Remo/, 'Milan-San Remo'], [/^Ronde van Brugge/, 'Tour of Bruges'], [/^Parijs-Roubaix/, 'Paris-Roubaix'], [/^Waalse Pijl/, 'La Flèche Wallonne'], [/^Luik-Bastenaken-Luik/, 'Liège-Bastogne-Liège'], [/^Ronde van Zwitserland/, 'Tour de Suisse'], [/^Ronde van Romandië/, 'Tour de Romandie'],
  [/^WK veldrijden/, 'Cyclo-cross World Championships'], [/^EK veldrijden/, 'European Cyclo-cross Championships'], [/^NK veldrijden/, 'Dutch Cyclo-cross Championships'], [/^BK veldrijden/, 'Belgian Cyclo-cross Championships'], [/^WK mountainbike/, 'Mountain Bike World Championships'], [/^EK mountainbike/, 'European Mountain Bike Championships'], [/^[NB]K mountainbike/, 'National Mountain Bike Championships'], [/^Olympische Spelen, mountainbike/, 'Olympic Games, mountain bike'],
  [/^EK in Denemarken/, 'European Championships in Denmark'], [/^Olympische Spelen/, 'Olympic Games'], [/^Spelen$/, 'Olympics'], [/^WK$/, 'Worlds'], [/^EK$/, 'Euros'], [/^[NB]K$/, 'Nationals'], [/^WK\\b/, 'World Championships'], [/^EK\\b/, 'European Championships'], [/^Wereldbeker/, 'World Cup'], [/^Europacup/, 'European Cup'],
  [/ beloften\\b/, ' under-23'], [/ junioren\\b/, ' juniors'], [/, wegrit/, ', road race'], [/, tijdrit/, ', time trial'], [/, etappe /, ', stage '], [/^Etappe /, 'Stage '], [/^Eindklassement/, 'Overall'], [/, eindklassement/, ', overall'],
  [/Göteborg/, 'Gothenburg'], [/Berlijn/, 'Berlin'], [/Hongkong/, 'Hong Kong'], [/Oostende/, 'Ostend'], [/Brussel$/, 'Brussels'], [/Antwerpen/, 'Antwerp'], [/^de Belgische wielerbond$/, 'Belgian Cycling'], [/^de KNWU$/, 'KNWU, the Dutch cycling federation']
].reduce((a, [r, e]) => a.replace(r, e), s || '');
`;
// Zinnen in de gegevens die vaak terugkomen, voor routes zonder eigen vertaling
const getal = s => s.replace(/[.,]/g, c => c === '.' ? ',' : '.');
const ALGEMEEN = [[/([\d.]+) hoogtemeters/g, (_, a) => getal(a) + ' metres of climbing'], [/slotklim van ([\d,]+) km aan ([\d,]+)%/gi, (m, a, b) => `${m[0] === 'S' ? 'F' : 'f'}inal climb of ${getal(a)} km at ${getal(b)}%`]];

const VERTAALD = {}; let f, vorige;
for (const r of readFileSync('engels.txt', 'utf8').split('\n')) {
  if (r.startsWith('## ')) VERTAALD[f = r.slice(3).trim()] = [];
  else if (f && /^[-~] /.test(r)) VERTAALD[f].push(vorige = { los: r[0] === '~', nl: r.slice(2), en: null });
  else if (f && /^\+ /.test(r)) vorige.en = r.slice(2);
  else if (f && /^\+> /.test(r)) vorige.en += '\n' + r.slice(3);
}
const fout = [], BROWSER = ['data.js', 'parcours.js', 'model.js', 'verslag.js'], tmp = mkdtempSync(join(tmpdir(), 'engels-'));
for (const x of readdirSync('.', { withFileTypes: true })) if (x.isFile() && /\.(m?js|html|json)$/.test(x.name)) copyFileSync(x.name, join(tmp, x.name));
cpSync('disciplines', join(tmp, 'disciplines'), { recursive: true });
for (const [naam, P] of Object.entries(VERTAALD)) {
  let t = readFileSync(naam, 'utf8');
  for (const { los, nl, en } of P) { if (en === null) throw Error('Geen Engels bij: ' + nl); if (t.includes(nl)) t = t.split(nl).join(en); else if (!los) fout.push(`${naam}: ${nl.slice(0, 120)}`); }
  if (naam === 'data.js') {
    for (const [r, e] of ALGEMEEN) t = t.replace(r, e);
    t = HULP + t.replace('if (typeof module !== "undefined") module.exports = DATA;', 'for (const k of Object.values(DATA.koersen)) { k.nl = k.naam; k.naam = ENG(k.naam); }');
  }
  if (naam === 'ranglijst.html') t = t.replace('<script>for(const f', () => `<script>${HULP}for(const f`);
  if (naam.endsWith('.mjs')) t = HULP + t;
  writeFileSync(join(tmp, naam), t);
}
if (fout.length) { rmSync(tmp, { recursive: true }); throw Error('Deze teksten staan niet meer zo in de Nederlandse versie. Pas engels.txt aan:\n' + fout.join('\n')); }
execFileSync(process.execPath, ['maak-site.mjs'], { cwd: tmp, stdio: 'inherit' });

// Alles naar en/: links naar pagina's krijgen /en ervoor, gedeelde bestanden komen uit de hoofdmap
rmSync('en', { recursive: true, force: true }); let n = 0;
const links = (t, los) => {
  t = t.replace(/(<a [^>]*?href=")\/(?!en\/)([^"]*)"/g, (m, a, p) => a.includes('data-taal') ? m : `${a}/en/${p}"`);
  return los ? t.replace(/(<(?:link|script)[^>]*? (?:href|src)=")(?![/h])([^"]+)"/g, (m, a, p) => `${a}${BROWSER.includes(p) ? '/en/' : '/'}${p}"`).replace(/(rel="canonical" href="https:\/\/www\.koersvrouw\.nl\/)/, '$1en/') : t;
};
const zet = (map) => { for (const x of readdirSync(join(tmp, map), { withFileTypes: true })) if (x.isFile() && x.name.endsWith('.html') && x.name !== '404.html') { mkdirSync(join('en', map), { recursive: true }); writeFileSync(join('en', map, x.name), links(readFileSync(join(tmp, map, x.name), 'utf8'), !map && /^(app|ranglijst)\.html$/.test(x.name))); n++; } };
for (const map of ['', 'rensters', 'koersen', 'analyses', 'veldrijden', 'mountainbike']) zet(map);
for (const x of BROWSER) copyFileSync(join(tmp, x), join('en', x));
rmSync(tmp, { recursive: true });

// Routeteksten zonder vertaling melden
const nl = /\b(het|een|van|met|en|naar|hoogtemeters|finish op|klim|etappe|hellingen|stroken)\b/;
for (const [b, re] of [['en/data.js', /^\s+(?:"\w+": "(.*)",?|\[".*?", "\w+", [\d.]+, "(.*)"\],?|\{"koers".*"tekst": "(.*?)",.*)$/gm], ['en/parcours.js', /noot: "(.*?)"/g]])
  for (const m of readFileSync(b, 'utf8').matchAll(re)) { const z = m[1] || m[2] || m[3] || ''; if (nl.test(z)) console.log('::warning::Nog geen Engelse tekst in engels.txt: ' + z); }
console.log(n, 'Engelse pagina\'s');
