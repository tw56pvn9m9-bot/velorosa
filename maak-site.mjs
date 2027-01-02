// Maakt de website: home, koersen, uitslagen, analyses en uitleg. Draai na maak-analyses.mjs en voor maak-sw.mjs.
// Ook het menu in app.html en ranglijst.html komt hiervandaan, zodat het overal gelijk is.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { maakVoorspellen } from './maak-voorspellen.mjs';
import { weerRegel } from './weerzin.mjs';
import { maak as maakDisciplines, soortMenu, rangMenu } from './maak-disciplines.mjs';
import { maak as maakNieuwsbrief } from './maak-nieuwsbrief.mjs';
import { maak as maakProfielen, profiel } from './maak-profielen.mjs';
const c = vm.createContext({ console }); c.window = c;
for (const f of ['weer', 'uitslagen', 'nieuw', 'finish', 'kalender', 'startlijsten', 'data', 'parcours', 'model', 'analyses', 'verslag', 'passend', 'rangdata']) vm.runInContext(readFileSync(f + '.js', 'utf8'), c);
const [DATA, Model, Parcours, Verslag, RANG, KALENDER] = vm.runInContext('[DATA, Model, Parcours, Verslag, RANG, KALENDER]', c);

const SITE = 'https://www.koersvrouw.nl/';
const vandaag = process.env.VANDAAG || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' });
const esc = s => String(s).replace(/[&<>"]/g, x => '&#' + x.charCodeAt() + ';');
const dag = (s, o) => new Date(s + 'T12:00Z').toLocaleDateString('nl-NL', { timeZone: 'UTC', ...o });
const datum = s => dag(s, { day: 'numeric', month: 'long', year: 'numeric' }), dm = s => dag(s, { day: 'numeric', month: 'long' }), kort = s => dag(s, { day: 'numeric', month: 'short' });
const plus = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
const pct = x => x > 0 && x < .01 ? '<1%' : Math.round(x * 100) + '%', km = x => String(x).replace('.', ',');
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const naam = k => DATA.koersen[k].naam, niveau = u => u.niveau || DATA.koersen[u.koers].niveau;
const TYPE = { sprint: 'Vlak, vaak een sprint', kassei: 'Kasseien en korte hellingen', heuvel: 'Heuvels', klim: 'Klimwerk, klassement' };
const TER = { sprint: 'Vlak', kassei: 'Kasseien', heuvel: 'Heuvels', klim: 'Bergen', tijdrit: 'Tijdrit', ploegentijdrit: 'Ploegentijdrit' };
const KLAS = new Set(['punten', 'berg', 'jongeren']), SOORT = { wwt: 'WorldTour', pro: 'ProSeries', top: 'WK, EK en Spelen' };
const PROF = Function(readFileSync('app.html', 'utf8').match(/const PROF=(\{.*?\});/)[0] + 'return PROF')();

// ---- Gegevens per koers ----
const isRonde = k => k.start !== k.eind;
const wanneer = k => !isRonde(k) ? datum(k.start) : (k.start.slice(0, 7) === k.eind.slice(0, 7) ? dag(k.start, { day: 'numeric' }) : dm(k.start)) + ' t/m ' + datum(k.eind);
const KP = k => '/koersen/' + slug(naam(k)) + '.html';
const AP = u => '/analyses/' + slug(naam(u.koers).replace(/ 20\d\d/g, '')) + '-' + u.datum.slice(0, 4) + '.html';
const grote = DATA.uitslagen.filter(u => !u.etappe && !KLAS.has(u.niveau) && SOORT[niveau(u)] && u.datum > '2021-08').sort((a, b) => a.datum < b.datum ? 1 : -1);
const grootSet = new Set(grote);
if (new Set(grote.map(AP)).size !== grote.length) throw Error('Twee analyses met hetzelfde adres');
const edities = koers => DATA.uitslagen.filter(u => u.koers === koers && !u.etappe && !KLAS.has(u.niveau)).sort((a, b) => a.datum < b.datum ? 1 : -1);
function etappes(k) {
  const n = Math.round((Date.parse(k.eind) - Date.parse(k.start)) / 864e5) + 1, vast = DATA.etappes[k.koers], vorig = DATA.uitslagen.filter(u => u.niveau === 'etappe' && u.koers === k.koers && u.datum < k.start), j = vorig.length ? vorig.at(-1).datum.slice(0, 4) : '';
  return Array.from({ length: n }, (_, i) => { const v = vast && vast[i], o = vorig.find(u => u.etappe === i + 1 && u.datum.startsWith(j)); return { nr: i + 1, datum: plus(k.start, i), route: v ? v[0] : '', terrein: v ? v[1] : o ? o.type : 'heuvel', km: v ? v[2] : 0, extra: v ? v[3] : '', bekend: !!v }; });
}
const gereden = k => DATA.uitslagen.filter(u => u.koers === k.koers && u.niveau === 'etappe' && u.datum >= k.start && u.datum <= k.eind);
// Startlijst van haal-startlijsten.mjs. We rekenen er pas mee als ze bijna compleet is
const start = k => c.STARTLIJSTEN[k.koers + k.eind], starters = k => { const s = start(k); return s && s.klaar ? s.ploegen.flatMap(p => p[1]) : undefined; };
// Zelfde berekening als de rekenaar, zonder eigen invoer
function voorspel(k, et) {
  const E = isRonde(k) ? etappes(k) : [], laatste = gereden(k).map(u => u.datum).sort().pop(), d = et ? et.datum : laatste ? plus(laatste, 1) : k.start;
  return Model.voorspel(DATA, k.koers, d, { start: isRonde(k) ? k.start : undefined, nog: E.filter(e => e.datum >= d).map(e => e.terrein), doel: et ? 'etappe' : 'eind', terrein: et ? et.terrein : undefined, alleen: starters(k), zonder: starters(k) && start(k).uit });
}
const K = DATA.kalender.map(k => { const uitslag = DATA.uitslagen.find(u => u.koers === k.koers && !u.etappe && !KLAS.has(u.niveau) && u.datum >= k.start && u.datum <= k.eind); return { ...k, uitslag, v: uitslag ? null : voorspel(k) }; });
const komend = K.filter(k => !k.uitslag && k.eind >= vandaag), seizoen = K.at(-1).eind.slice(0, 4);

// ---- Pagina ----
const LOGO = readFileSync('app.html', 'utf8').match(/<svg[^>]*aria-label="De Koersvrouw">.*?<\/svg>/s)[0];
const MENU = [['/', 'Home', '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'], ['/koersen.html', 'Koerskalender', '<path d="M4 5h16v16H4zM4 10h16M8 2v5M16 2v5"/>'], ['/uitslagen.html', 'Uitslagen', '<path d="M5 22V3M5 4h14l-3 4 3 4H5"/>'], ['/ranglijst.html', 'Ranglijst', '<path d="M4 21v-7h5V8h6v4h5v9zM9 14v7M15 12v9"/>'], ['/veldrijden.html', 'Veldrijden', '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-8h5l3 8M9 10l4 6M8 6h3"/>']];
const menu = aan => `<nav class="tabs" aria-label="Menu">${MENU.map(([h, t, p]) => `<a href="${h}"${h === aan ? ' class="aan" aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>${t}</a>`).join('')}<a class="breed${aan === '/over.html' ? ' aan' : ''}" href="/over.html">Over</a></nav>`;
// Taalkeuze. De Engelse pagina's maakt maak-engels.mjs, met hetzelfde adres onder /en/
const TAAL = 'nl', wissel = pad => pad === 'index.html' ? '' : pad;
const taalMenu = pad => `<details class="taal"><summary aria-label="Taal: Nederlands">NL</summary><div>${[['nl', 'Nederlands', '/'], ['en', 'English', '/en/']].map(([t, n, h]) => `<a data-taal="${t}" hreflang="${t}" lang="${t}"${t === TAAL ? ' aria-current="true"' : ''} href="${h}${wissel(pad)}">${n}</a>`).join('')}</div></details>`;
const merk = pad => `<header class="merk"><a href="/" aria-label="De Koersvrouw, naar home">${LOGO}</a>${taalMenu(pad)}<a class="over" href="/over.html">Over</a>`;
// Andere talen voor zoekmachines. Wie eerder Engels koos, gaat meteen door naar de Engelse pagina
const TALEN = pad => `<!--talen--><link rel="alternate" hreflang="nl" href="${SITE}${wissel(pad)}"><link rel="alternate" hreflang="en" href="${SITE}en/${wissel(pad)}"><link rel="alternate" hreflang="x-default" href="${SITE}${wissel(pad)}"><script>try{if(localStorage.taal==='en')location.replace('/en'+location.pathname+location.search+location.hash)}catch{}</script><!--/talen-->`;
// Sociale media. Staat onderaan elke pagina, ook in de rekenaar en de ranglijst
// Aanmelden voor de nieuwsbrief gaat per mail, tot er een nieuwsbriefdienst is
const NIEUWS = 'mailto:ciao@koersvrouw.nl?subject=' + encodeURIComponent('Aanmelden nieuwsbrief') + '&amp;body=' + encodeURIComponent('Ciao! Ik wil graag de nieuwsbrief van De Koersvrouw ontvangen op dit e-mailadres.');
const INSTA = 'https://www.instagram.com/dekoersvrouw/', FACEBOOK = 'https://www.facebook.com/share/1A7ie2XkXk/', insta = `<a href="${INSTA}" rel="me noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><path d="M17.2 6.8h.01"/></svg>Volg @dekoersvrouw op Instagram</a>`, sociaal = `<p class="sociaal">${insta}<a href="${FACEBOOK}" rel="me noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M13 21v-9.5a2.5 2.5 0 0 1 2.5-2.5H17M10 13.5h6"/></svg>Volg ons op Facebook</a><a href="/#nieuwsbrief"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zM3 6l9 7 9-7"/></svg>Nieuwsbrief</a></p>`;
const voet = `<footer class="b voet"><p><b>De Koersvrouw.</b> Kijkt vooruit. Pluist het uit.</p>${sociaal}<p><a href="/over.html">Over De Koersvrouw</a><a href="/uitleg.html">Zo werkt het</a><a href="/uitleg.html#bronnen">Bronnen</a><a href="/uitleg.html#privacy">Privacy</a></p><p>Uitslagen: UCI DataRide. Kansen zijn een eigen berekening, geen gokadvies.</p></footer>`;
const paden = [];
function pagina(pad, aan, titel, oms, inhoud, script = '') {
  const url = SITE + (pad === 'index.html' ? '' : pad), t = esc(titel), o = esc(oms);
  if (pad !== '404.html') paden.push(url);
  writeFileSync(pad, `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${t}</title><meta name="description" content="${o}">${pad === '404.html' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}">${TALEN(pad)}`}<meta property="og:title" content="${t}"><meta property="og:description" content="${o}"><meta property="og:type" content="website"><meta property="og:locale" content="nl_NL"><meta property="og:image" content="${SITE}deelbeeld.png"><meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icoon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="De Koersvrouw"><meta name="theme-color" content="#26101b">
<link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/site.css"></head><body class="site">${script.startsWith('<script>/*eerst*/') ? script : ''}
${merk(pad === '404.html' ? 'index.html' : pad)}</header>
${menu(aan)}
<main>${inhoud}</main>
${voet}${script.startsWith('<script>/*eerst*/') ? '' : script}<script src="/app.js"></script></body></html>
`);
}
const jr = seizoen, ploeg = r => DATA.ploeg(r, jr) || '';
const balk = (w, m) => `<span class="balk"><i style="width:${(w / m * 100).toFixed(1)}%"></i></span>`;
const favRij = (r, i, m) => `<div class="rij"><span class="rug k">${i + 1}</span><span><span class="naam">${esc(r.naam)}</span><span class="z sub">${esc(ploeg(r.naam))}</span>${balk(r.win, m)}</span><span class="pct k">${pct(r.win)}</span></div>`;
const koersRij = k => `<li><a href="${KP(k.koers)}"><span class="z">${kort(k.start)}</span><span><b>${esc(naam(k.koers))}</b><span class="z sub">${k.uitslag ? 'Gewonnen door ' + esc(k.uitslag.podium[0]) : k.v.lijst[0] ? 'Favoriet: ' + esc(k.v.lijst[0].naam) + ', ' + pct(k.v.lijst[0].win) : ''}</span></span></a></li>`;
const anRij = (u, met) => `<li data-j="${u.datum.slice(0, 4)}" data-s="${niveau(u)}"><a href="${AP(u)}"><span class="z">${kort(u.datum)}</span><span><b>${esc(naam(u.koers))}</b><span class="z sub">${met ? esc(Verslag.maak(DATA, u).verloop) : esc(u.podium.slice(0, 3).join(', '))}</span></span></a></li>`;
const test = d => Model.rapport(Model.terugtest(DATA, '2026', { doel: d })), zonder = Model.rapport(Model.terugtest(DATA, '2026', { doel: 'eind' }, false)), T = test('eind');

// ---- Andere disciplines ----
const ANDERS = maakDisciplines({ pagina, esc, kort, datum, dm, dag, pct, vandaag, DATA, profiel });

// ---- Profielen van de top 100 ----
maakProfielen({ pagina, esc, datum, DATA, RANG, cross: ANDERS.cross, analyse: (koers, dat, et) => { const u = !et && grote.find(u => u.koers === koers && u.datum === dat); return u ? AP(u) : ''; } });
const wie = n => profiel(n) ? `<a href="${profiel(n)}">${esc(n)}</a>` : esc(n);

// ---- Home ----
{
  const k = komend[0], st = RANG.standen[Object.keys(RANG.standen).sort().pop()], top = d => [...st].filter(r => r[RANG.delen.indexOf(d) + 1] >= 0).sort((a, b) => b[RANG.delen.indexOf(d) + 1] - a[RANG.delen.indexOf(d) + 1]), m = k && k.v.lijst[0]?.win || 1, bezig = k && k.start <= vandaag && isRonde(k);
  pagina('index.html', '/', 'De Koersvrouw: alles over vrouwenkoersen, vooraf en achteraf', 'De Koersvrouw is een site over vrouwenwielrennen, met een koerskalender, winstkansen, uitslagen met analyse en een ranglijst van alle rensters.',
    `<div class="kop held p b"><h1>Kijkt vooruit. Pluist het uit.</h1><p>Wie wint de volgende koers? Hier zie je welke rensters kans maken, op de weg en in het veld. Na de finish lees je hoe het echt ging.</p><p class="sociaal">${insta}</p>
<svg viewBox="0 0 400 84" preserveAspectRatio="none" aria-hidden="true"><path d="${PROF.heuvel}" fill="#26101b"/></svg></div>
<section class="b"><h2>Wat vind je hier?</h2><ul class="lijst gids">${[['/koersen.html', 'Koerskalender', `Alle ${K.length + KALENDER.koersen.length} koersen van ${seizoen} op datum, op de weg, van WorldTour tot klasse 2, met favorieten en parcours.`], ['/uitslagen.html', 'Uitslagen en analyses', `De grote koersen sinds 2021. Wie won, hoe ging het, en klopte de voorspelling?`], ['/ranglijst.html', 'Ranglijst', 'Alle rensters met een score, ook per terrein: sprinten, heuvels, bergen, kasseien en tijdrijden. En de beste veldrijdsters. De top 100 heeft een eigen profiel met grafieken.'], ['/voorspellen.html', 'Zelf voorspellen', 'Kies jouw top 3, op de weg en in het veld. Na de finish zie je of je het beter deed dan wij.']].map(([h, t, z]) => `<li><a href="${h}"><b>${t}</b><span class="z sub">${z}</span></a></li>`).join('')}</ul><h2 class="ruim">Ook in het veld</h2><p>Van het veldrijden vind je hier ook de kalender, de kansen en de analyses. Dit komt eraan:</p><ul class="lijst gids">${ANDERS.straks.map(({ X, k, r, o, win }) => `<li><a href="/${X.map}.html"><b>${X.t}</b><span class="z sub">${k.start <= vandaag ? k.eind > vandaag ? 'Nu bezig' : 'Vandaag' : dm(k.start)}: ${esc(k.naam)}.${r ? ` Favoriet${o ? ' op de ' + o : ''}: ${esc(r)}, ${pct(win)}.` : ''}</span></a></li>`).join('')}</ul></section>
<section class="b kol" style="padding-top:0">${k ? `<div><h2>${bezig ? 'Nu bezig' : 'De volgende koers'}</h2><div class="kaart" style="margin-top:0"><h2>${esc(naam(k.koers))}</h2><span class="z">${wanneer(k)}</span>${k.v.lijst.slice(0, 3).map((r, i) => favRij(r, i, m)).join('')}<a class="knop" href="${KP(k.koers)}">Bekijk alle kansen</a></div></div>` : ''}
<div><h2>Daarna in de WorldTour</h2><ul class="lijst">${komend.slice(1, 6).map(koersRij).join('')}</ul><p><a href="/koersen.html">Hele koerskalender</a></p></div>
<div><h2>Laatste uitslagen</h2><ul class="lijst">${grote.slice(0, 4).map(u => anRij(u, 1)).join('')}</ul><p><a href="/uitslagen.html">Alle uitslagen en analyses</a></p></div></section>
<section class="b band"><h2>Hoe vaak klopt het?</h2><div class="cijfers"><div><div class="k">${T.winnaar1} van ${T.n}</div>keer won onze topfavoriet</div><div><div class="k">${T.winnaar5} van ${T.n}</div>keer kwam de winnares uit onze top 5</div></div><p class="z">Alle WorldTour-koersen van 2026, achteraf nagerekend met de startlijst en alleen uitslagen van vóór de start. Zolang de startlijst niet bekend is, zitten we er vaker naast. <a href="/uitleg.html">Zo werkt het</a></p></section>
<section class="b kol"><div><h2>De beste rensters</h2>${top('alg').slice(0, 5).map((r, i) => `<div class="rij"><span class="rug k">${i + 1}</span><span><span class="naam">${wie(RANG.namen[r[0]])}</span><span class="z sub">${esc(r[RANG.delen.length + 1] || '')}</span>${balk(r[1], 100)}</span><span class="pct k">${Math.round(r[1])}</span></div>`).join('')}<p><a href="/ranglijst.html">Hele ranglijst</a></p></div>
<div><h2>De beste op elk terrein</h2><ul class="lijst">${[['sprint', 'Sprinten'], ['heuvel', 'Heuvels'], ['klim', 'Bergen'], ['kassei', 'Kasseien'], ['tijdrit', 'Tijdrijden']].map(([d, t]) => `<li><a href="${profiel(RANG.namen[top(d)[0][0]]) || '/ranglijst.html'}"><span class="z">${t}</span><b>${esc(RANG.namen[top(d)[0][0]])}</b></a></li>`).join('')}</ul><p class="z">Bijgewerkt tot en met ${datum(RANG.bijgewerkt)}.</p></div></section>
<section class="b" style="padding-top:0"><h2>Weet jij het beter?</h2><p>Kies jouw top 3 voor de volgende koers en deel hem. Na de finish zie je of je het beter deed dan wij.</p><a class="knop" href="/voorspellen.html">Zelf voorspellen</a></section>
<section class="b band" id="nieuwsbrief"><h2>De nieuwsbrief</h2><p>Gratis in je mail. Dit krijg je:</p><ul class="post"><li><b>Iedere week:</b> de koersen en analyses van deze en de afgelopen week.</li><li><b>De dag voor een WorldTour-koers:</b> een aparte nieuwsbrief met onze favorieten.</li><li><b>De dag na een WorldTour-koers:</b> een aparte nieuwsbrief over hoe het ging en of onze voorspelling klopte.</li></ul><a class="knop" href="${NIEUWS}">Meld je aan per mail</a><p class="z">De knop opent een mail die al is ingevuld. Je hoeft hem alleen te versturen. Opent er niets? Mail dan zelf naar ciao@koersvrouw.nl. Afmelden kan altijd op dezelfde manier. <a href="/uitleg.html#privacy">Zo gaan we met je adres om</a></p></section>`,
    // Oude links en beginschermen wezen met een # naar de rekenaar
    `<script>/*eerst*/if(/^#(koers|analyse|uitslag|test)\\b/.test(location.hash))location.replace('/app.html'+location.hash)</script>`);
}

// ---- Zelf voorspellen: jouw top 3 ----
{
  const sub = (r, k) => DATA.ploeg(r, k.start.slice(0, 4)) || '', weg = k => ({ sleutel: slug(naam(k.koers)) + '-' + k.eind.slice(0, 4), pad: KP(k.koers).slice(1), naam: naam(k.koers), dag: k.start, datum: wanneer(k) });
  maakVoorspellen({ pagina, esc, vandaag,
    koersen: [...K.filter(k => !k.uitslag && k.v).map(k => ({ ...weg(k), lijst: !!starters(k), v: k.v.alle.map(r => ({ naam: r.naam, sub: sub(r.naam, k), win: r.win })) })), ...ANDERS.zelf.koersen],
    klaar: [...K.filter(k => k.uitslag && k.eind > plus(vandaag, -21)).map(k => ({ ...weg(k), podium: k.uitslag.podium.slice(0, 3), onze: Model.voorspel(DATA, k.koers, k.start, { start: isRonde(k) ? k.start : undefined, doel: 'eind', alleen: k.uitslag.starters }).lijst.slice(0, 3).map(r => r.naam) })), ...ANDERS.zelf.klaar] });
}

// ---- Koerskalender ----
{
  const KL = [['wwt', 'WorldTour'], ['top', 'WK en EK'], ['pro', 'ProSeries (1.Pro en 2.Pro)'], ['k1', 'Klasse 1 (1.1 en 2.1)'], ['k2', 'Klasse 2 (1.2 en 2.2)']], soort = x => /Pro/.test(x) ? 'pro' : /1$/.test(x) ? 'k1' : /2$/.test(x) ? 'k2' : 'top';
  const fav = r => r ? 'Favoriet: ' + esc(r.naam) + ', ' + pct(r.win) : '';
  const rijen = [...K.map(k => ({ s: k.start, e: k.eind, n: naam(k.koers), kl: 'WorldTour', so: 'wwt', h: KP(k.koers), z: k.uitslag ? 'Gewonnen door ' + esc(k.uitslag.podium[0]) : fav(k.v.lijst[0]) })),
    ...KALENDER.koersen.map(([s, e, n, kl, koers]) => {
      const u = koers && DATA.uitslagen.find(u => u.koers === koers && !u.etappe && !KLAS.has(u.niveau) && u.datum >= s && u.datum <= e), o = koers && !u && e >= vandaag && DATA.overig.find(o => o.koers === koers && o.zeker);
      const v = o && Model.voorspel(DATA, koers, s, { doel: 'overig', alleen: starters(o) || o.vorige, terrein: DATA.koersen[koers].type }).lijst[0];
      return { s, e, n, kl, so: soort(kl), h: u && grootSet.has(u) ? AP(u) : o ? '/app.html#koers=' + koers : '', z: u ? 'Gewonnen door ' + esc(u.podium[0]) : fav(v) };
    })].sort((a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : (b.so === 'wwt') - (a.so === 'wwt') || a.n.localeCompare(b.n));
  const volgende = rijen.find(r => r.e >= vandaag), maanden = [...new Set(rijen.map(r => r.s.slice(0, 7)))];
  const rij = r => { const t = `<span class="z">${kort(r.s)}</span><span><b>${esc(r.n)}</b><span class="z sub">${[r.e > r.s ? 't/m ' + kort(r.e) : '', r.z].filter(Boolean).join('. ')}</span></span><span class="klas${r.so === 'wwt' ? ' wt' : ''}">${r.kl}</span>`; return `<li data-s="${r.so}"${r === volgende ? ' id="volgende"' : ''}>${r.h ? `<a href="${esc(r.h)}">${t}</a>` : `<div class="leeg">${t}</div>`}</li>`; };
  pagina('koersen.html', '/koersen.html', `Koerskalender ${seizoen}: alle vrouwenkoersen op datum | De Koersvrouw`, `Alle ${rijen.length} vrouwenkoersen van ${seizoen} op datum, met klasse en favoriet. Van WorldTour tot 1.1 en 1.2.`,
    `<div class="kop b">${soortMenu('/koersen.html')}<h1>Koerskalender ${seizoen}</h1><p>Alle ${rijen.length} koersen op datum. Achter elke koers staat de klasse.</p><div class="filter"><select id="fs" aria-label="Soort koers"><option value="">Alle koersen</option>${KL.map(([a, b]) => `<option value="${a}">${b}</option>`).join('')}</select></div>${volgende && volgende !== rijen[0] ? '<p><a href="#volgende">Naar de volgende koers</a></p>' : ''}</div><section class="b"><details class="vraag"><summary>Wat betekent 1.1, 2.Pro of WorldTour?</summary><p>Het eerste cijfer zegt hoe lang de koers duurt: 1 is een eendagskoers, 2 een rittenkoers van meer dagen. Daarachter staat het niveau. WorldTour is het hoogste, dan Pro, dan klasse 1 en dan klasse 2. Een 1.2 is dus een eendagskoers van klasse 2.</p></details>${maanden.map(m => `<div data-blok><h3>${dag(m + '-01', { month: 'long' }).replace(/^./, x => x.toUpperCase())}</h3><ul class="lijst kal">${rijen.filter(r => r.s.startsWith(m)).map(rij).join('')}</ul></div>`).join('')}
<p class="z">Bron: UCI en Domestique. Data kunnen nog veranderen. Nationale kampioenschappen staan er niet bij. Bij koersen onder de WorldTour rekenen we met de rensters die er de vorige keer bij waren. Staat er geen favoriet, dan weten we nog te weinig van die koers.</p></section>`,
    `<script>{const s=document.getElementById('fs'),f=()=>document.querySelectorAll('[data-blok]').forEach(b=>{let x=0;b.querySelectorAll('li').forEach(l=>{l.hidden=!!(s.value&&l.dataset.s!==s.value);x+=!l.hidden});b.hidden=!x});s.onchange=f;f();addEventListener('pageshow',f)}</script>`);
}

const plekNaam = w => naam(w.koers).replace(/ 20\d\d$/, '') + (w.etappe ? ', etappe ' + w.etappe : '') + (w.klassement ? ', ' + { punten: 'puntenklassement', berg: 'bergklassement', jongeren: 'jongerenklassement' }[w.klassement] : '');
for (const d of ['koersen', 'analyses']) { rmSync(d, { recursive: true, force: true }); mkdirSync(d); }

const zelfSleutel = k => slug(naam(k.koers)) + '-' + k.eind.slice(0, 4);
for (const k of K) {
  const n = naam(k.koers), R = isRonde(k), type = DATA.koersen[k.koers].type, pc = Parcours.data[k.koers], px = pc && !R && pc.km ? pc : null, j = k.eind.slice(0, 4), l = k.v ? k.v.lijst.slice(0, 10) : [], m = l[0]?.win || 1, rol = Model.rollen(DATA, k.start), ed = edities(k.koers).filter(u => u !== k.uitslag), G = gereden(k), u = k.uitslag;
  const vorm = Parcours.heeftVorm(px) ? Parcours.vorm(px) : PROF[type];
  const kansen = !l.length ? '' : `<h2>Wie wint?</h2><div class="hd z"><span>Tik op een renster voor uitleg</span><span>Winst</span><span>Podium</span></div>${l.map((r, i) => `<details><summary class="rij w"><span class="rug k">${i + 1}</span><span><span class="naam">${esc(r.naam)}</span><span class="z sub">${esc([ploeg(r.naam), rol(r.naam)].filter(Boolean).join(', '))}</span>${balk(r.win, m)}</span><span class="pct k">${pct(r.win)}</span><span class="pct p k">${pct(r.podium)}</span></summary><div class="uit"><p class="z">Telt het zwaarst mee:</p><ul>${r.waarom.map(w => `<li>${w.plek}e in ${esc(plekNaam(w))} ${w.jaar}</li>`).join('')}</ul><p><a href="/ranglijst.html#renster=${encodeURIComponent(r.naam)}">Haar scores per terrein</a></p></div></details>`).join('')}
<p class="z">${G.length ? `Hierin ${G.length === 1 ? 'telt 1 gereden etappe' : `tellen ${G.length} gereden etappes`} mee.` : starters(k) ? 'Alleen rensters van de startlijst tellen mee.' : 'Dit is nog zonder startlijst: we rekenen met iedereen die het afgelopen jaar WorldTour reed. Een favoriet kan dus nog ontbreken. Zodra de startlijst bekend is, rekenen we daar vanzelf mee.'}</p><a class="knop" href="/voorspellen.html#${zelfSleutel(k)}">Zelf voorspellen</a>`;
  const sl = !u && start(k), lijst = !sl ? '' : `<h2 style="margin-top:34px">Startlijst</h2><p>${sl.klaar ? '' : `Nog niet compleet: van ${sl.vol} van de ${sl.ploegen.length} ploegen weten we wie er start. We rekenen ermee zodra de lijst bijna vol is. `}Laatst gewijzigd op ${datum(sl.op)}.</p><details class="vraag"><summary>Bekijk de ${sl.ploegen.reduce((a, p) => a + p[1].length, 0)} rensters</summary>${sl.ploegen.filter(p => p[1].length).map(([p, r]) => `<p><b>${esc(p)}</b><br>${r.map(n => esc(n) + (sl.uit.includes(n) ? ' (uitgestapt)' : '')).join(', ')}</p>`).join('')}</details><p class="z">Bron: <a href="${esc(sl.url)}">Domestique</a>.</p>`;
  const route = px ? `<h2 style="margin-top:34px">Parcours</h2>${Parcours.toon(px)}${Parcours.onder(pc, +j)}` : '';
  const rit = !R ? '' : `<h2 style="margin-top:34px">Etappes</h2>${etappes(k).some(e => !e.bekend) ? `<p class="z">De route van ${j} zit nog niet in onze gegevens. We rekenen met het terrein van de vorige editie.</p>` : `<p class="z">Tik op een etappe voor het profiel en de ${u ? 'uitslag' : 'favorieten'}.</p>`}` + etappes(k).map(e => {
    const g = G.find(x => x.etappe === e.nr), x = e.bekend && pc && (pc.etappes || [])[e.nr - 1], f = !g && !u && e.terrein !== 'ploegentijdrit' ? voorspel(k, e).lijst.slice(0, 3) : [];
    return `<details class="etap"><summary><span class="rug k">${e.nr}</span><span><span class="naam">${esc(e.route || TER[e.terrein])}</span><span class="z sub">${dm(e.datum)}${e.route ? ', ' + TER[e.terrein].toLowerCase() : ''}${e.km ? ', ' + km(e.km) + ' km' : ''}${g ? '. Gewonnen door ' + esc(g.podium[0]) : ''}</span></span></summary><div class="uit">${e.extra ? `<p>${esc(e.extra)}</p>` : ''}${x ? Parcours.toon(x) : ''}${g ? `<p><b>Uitslag:</b> ${esc(g.podium.slice(0, 3).join(', '))}.</p>` : f.length ? `<p><b>Favorieten:</b> ${f.map(r => esc(r.naam) + ' (' + pct(r.win) + ')').join(', ')}.</p>` : e.terrein === 'ploegentijdrit' && !u ? '<p>Een ploegentijdrit voorspellen we niet.</p>' : ''}</div></details>`;
  }).join('') + (pc && pc.etappes ? Parcours.onder(pc, +j) : '');
  const oud = ed.length ? `<h2 style="margin-top:34px">Eerdere edities</h2>${ed.slice(0, 8).map(e => `<div class="ed"><span class="k">${e.datum.slice(0, 4)}</span><span>${esc(e.podium.slice(0, 3).join(', '))}${grootSet.has(e) ? ` <a class="sub" style="padding:6px 0" href="${AP(e)}">Lees de analyse</a>` : ''}</span></div>`).join('')}` : '';
  const klaar = u ? `<h2>Uitslag</h2><div>${u.podium.slice(0, 3).map((r, i) => `<div class="rij"><span class="rug k">${i + 1}</span><span class="naam">${esc(r)}</span></div>`).join('')}</div><p>${esc(Verslag.maak(DATA, u).verloop)}</p>${grootSet.has(u) ? `<a class="knop" href="${AP(u)}">Lees de analyse</a>` : ''}` : '';
  pagina('koersen/' + slug(n) + '.html', '/koersen.html', u ? `${n} ${j}: uitslag en parcours | De Koersvrouw` : `${n} ${j}: wie wint? | De Koersvrouw`, u ? `${n} ${j} werd gewonnen door ${u.podium[0]}. Uitslag, parcours en analyse.` : `Wie wint ${n} ${j}? Winstkansen, parcours en eerdere winnaressen.${l[0] ? ` Favoriet: ${l[0].naam}, ${pct(l[0].win)}.` : ''}`,
    `<div class="kop p b"><p class="pad"><a href="/koersen.html">Koerskalender</a></p><h1>${esc(n)}</h1><p>${wanneer(k)}. ${TYPE[type]}.</p>${DATA.parcours[k.koers] ? `<p>${esc(DATA.parcours[k.koers])}</p>` : ''}${R || u ? '' : weerRegel(k.koers, k.start, vandaag)}${!u && k.start >= vandaag && l.length ? `<a class="knop wit" href="/voorspellen.html#${zelfSleutel(k)}">Zelf voorspellen</a>` : ''}<svg viewBox="0 0 400 84" preserveAspectRatio="none" aria-hidden="true"><path d="${vorm}" fill="#26101b"/></svg></div><section class="b">${klaar}${kansen}${lijst}${route}${rit}${oud}</section>`.replace('<section', `<style>${Parcours.css}</style><section`));
}

// ---- Uitslagen en analyses ----
const jaren = [...new Set(grote.map(u => u.datum.slice(0, 4)))];
pagina('uitslagen.html', '/uitslagen.html', 'Uitslagen en analyses van vrouwenkoersen | De Koersvrouw', 'Uitslagen van alle grote vrouwenkoersen sinds 2021, met per koers een analyse.',
  `<div class="kop b">${soortMenu('/koersen.html')}<h1>Uitslagen</h1><p>Van elke grote koers sinds augustus 2021 de eerste drie. Tik op een koers voor de hele analyse.</p><div class="filter"><select id="fj" aria-label="Seizoen"><option value="">Alle seizoenen</option>${jaren.map(j => `<option>${j}</option>`).join('')}</select><select id="fs" aria-label="Soort koers"><option value="">Alle koersen</option>${Object.entries(SOORT).map(([a, b]) => `<option value="${a}">${b}</option>`).join('')}</select></div></div><section class="b">${jaren.map(j => `<div data-blok><h3>${j}</h3><ul class="lijst">${grote.filter(u => u.datum.startsWith(j)).map(u => anRij(u)).join('')}</ul></div>`).join('')}<p id="leeg" hidden>Geen koersen gevonden. Kies een ander seizoen of soort.</p></section>`,
  `<script>{const j=document.getElementById('fj'),s=document.getElementById('fs'),f=()=>{let n=0;document.querySelectorAll('[data-blok]').forEach(b=>{let x=0;b.querySelectorAll('li').forEach(l=>{l.hidden=!!(j.value&&l.dataset.j!==j.value||s.value&&l.dataset.s!==s.value);x+=!l.hidden});b.hidden=!x;n+=x});document.getElementById('leeg').hidden=!!n};j.onchange=s.onchange=f;f();addEventListener('pageshow',f)}</script>`);

const inKal = new Set(K.map(k => k.koers));
for (const u of grote) {
  const L = Verslag.lang(DATA, u), n = naam(u.koers).replace(/ 20\d\d/g, ''), j = u.datum.slice(0, 4), w = (DATA.weer || {})[u.koers + u.datum], b = DATA.bijzonderheden.find(x => x.koers === u.koers && x.datum === u.datum), vor = edities(u.koers).find(x => x.datum < u.datum && grootSet.has(x));
  const rij = (x, re, z) => `<div class="tt"><span class="rug k">${x.plek}</span><span><span class="naam">${esc(x.r)}</span><span class="z">${esc(z)}</span></span>${re}</div>`;
  pagina(AP(u).slice(1), '/uitslagen.html', `${n} ${j}: uitslag en analyse | De Koersvrouw`, `${Verslag.maak(DATA, u).verloop} Uitslag, tijdsverschillen en analyse.`,
    `<div class="kop b"><p class="pad"><a href="/uitslagen.html">Alle uitslagen</a></p><h1>${esc(n)} ${j}</h1><p>${datum(u.datum)}. ${esc(Verslag.maak(DATA, u).verloop)}</p></div><section class="b tekst"><p class="kern">${esc(L.kern)}</p>${w ? `<p class="z">Weer: ${Math.round(w.temp)} °C, ${w.regen < .5 ? 'droog' : km(w.regen) + ' mm regen'}, wind tot ${Math.round(w.wind)} km/u</p>` : ''}${b ? `<p>${esc(b.tekst)} <span class="z">Bron: ${esc(b.bron)}</span></p>` : ''}
<div class="kol"><div><h3>De eerste tien</h3>${L.top10.map(x => rij(x, `<span class="re"><span class="k">${esc(x.op)}</span><span class="z">${x.verwacht ? 'verwacht ' + x.verwacht + 'e' : 'niet voorzien'}</span></span>`, x.ploeg)).join('')}</div>${L.favorieten.length ? `<div><h3>Zo verging het onze favorieten</h3>${L.favorieten.map(x => rij(x, `<span class="re${x.raak ? ' raak' : ''}"><span class="k">${esc(x.uitslag)}</span></span>`, x.kans + ' kans')).join('')}<p class="z">Achteraf nagerekend, met alleen uitslagen van vóór de koers.</p></div>` : ''}</div>
${L.delen.map(d => `<h3>${esc(d.kop)}</h3>${d.zinnen.length ? `<p>${esc(d.zinnen.join(' '))}</p>` : ''}${d.punten.length ? `<ul>${d.punten.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}`).join('')}
${L.etappes.length ? `<h3>Etappe voor etappe</h3>${L.leiding ? '<p class="z">Wie de leiding had, rekenen we zelf uit met de etappetijden en de bonificaties aan de finish.</p>' : ''}${L.etappes.map(e => `<p><b>Etappe ${e.nr}, ${dm(e.datum)}${TER[e.type] ? ' (' + TER[e.type].toLowerCase() + ')' : ''}</b><br>${esc(e.tekst)}</p>`).join('')}` : ''}
<p>${inKal.has(u.koers) ? `<a class="knop" href="${KP(u.koers)}">${esc(n)} ${seizoen}</a>` : ''}${vor ? `<a class="knop" href="${AP(vor)}">Analyse van ${vor.datum.slice(0, 4)}</a>` : ''}</p></section>`);
}

// ---- Uitleg en 404 ----
const rijen = [['Eendagskoersen en eindklassementen', T], ['Etappes', test('etappe')], ['Puntenklassementen', test('punten')], ['Bergklassementen', test('berg')], ['Jongerenklassementen', test('jongeren')]];
pagina('uitleg.html', '', 'Zo werkt het | De Koersvrouw', 'Hoe De Koersvrouw winstkansen berekent, hoe vaak het klopt, welke bronnen we gebruiken en hoe het zit met je privacy.',
  `<div class="kop b"><h1>Zo werkt het</h1><p>Geen onderbuikgevoel, wel uitslagen. En vaak genoeg mis.</p></div><section class="b">
<h2>De berekening</h2><p>Elke plaats bij de eerste twintig levert punten op. Recente koersen, zware koersen en koersen op vergelijkbaar terrein tellen zwaarder. Daarna delen we door het aantal starts. Zo ontstaat per renster een kans om te winnen.</p><p>Tijdens een ronde tellen de gereden etappes en de tijdsverschillen mee. Een kans van 30% betekent: van tien van zulke koersen wint zij er ongeveer drie.</p>
<h2 style="margin-top:28px">Hoe vaak klopt het?</h2><p>Dit is seizoen 2026, achteraf nagerekend. Per koers kende het model de startlijst en alleen uitslagen van vóór die dag. Het is niet op 2026 afgesteld.</p><table><thead><tr><th>Onderdeel</th><th>Topfavoriet won</th><th>Winnares uit top 5</th></tr></thead><tbody>${rijen.map(([t, r]) => `<tr><td>${t}</td><td>${r.winnaar1} van ${r.n}</td><td>${r.winnaar5} van ${r.n}</td></tr>`).join('')}</tbody></table><p>Zonder startlijst klopt het minder vaak. Dan won de topfavoriet ${zonder.winnaar1} van de ${zonder.n} koersen, en kwam de winnares ${zonder.winnaar5} keer uit de top 5. We kijken een paar keer per dag of er voor koersen in de komende drie weken al een startlijst is. Is die bijna compleet, dan tellen vanzelf alleen die rensters mee. Op de pagina van de koers zie je of dat al zo is.</p>
<h2 style="margin-top:28px">Veldrijden</h2><p>Daar rekent het model op dezelfde manier: punten voor de eerste twintig, en recente uitslagen tellen zwaarder. De vorm van de laatste weken telt flink mee. Zand, modder en hoogtemeters kent het model niet apart. Hoe vaak het klopt, staat op de <a href="/veldrijden.html">pagina over veldrijden</a>.</p><h2 style="margin-top:28px">Het weer</h2><p>Vanaf een week voor de koers laten we bij crossen en grote eendagskoersen de weersverwachting zien. Het weer telt niet mee in de kansen. We hebben het getest op 48 crossen, en de voorspelling werd er niet beter van.</p><h2 style="margin-top:28px">De analyses</h2><p>Na elke koers vergelijken we de uitslag met wat we vooraf verwachtten. De tekst maakt de computer uit plaatsen, tijden en uitvallers. Een val of vlucht staat er alleen in als we daar een nieuwsbericht over hebben; dan staat de bron erbij.</p>
<h2 style="margin-top:28px">Ranglijst en parcours</h2><p>De ranglijst geeft elke renster een score per terrein. Per koers mengen we die scores naar wat het parcours vraagt. Zo zie je wie er goed bij past. Die score staat los van de winstkansen, die ook kijken naar eerdere edities en recente uitslagen.</p><p>Voor het veldrijden is er een <a href="/veldrijden/ranglijst.html">eigen ranglijst</a>. Die werkt hetzelfde, maar zonder terrein.</p>
<h2 style="margin-top:28px">Wat het model niet weet</h2><p>Ziekte, valpartijen, ploegtactiek en het weer. Zonder startlijst weet het ook niet wie er meedoet. Gebruik de kansen dus niet om te gokken.</p>
<h2 style="margin-top:28px" id="bronnen">Bronnen</h2><p>Uitslagen, ploegen en geboortejaren: UCI DataRide. De kalender van het veldrijden komt ook van de UCI. Startlijsten: Domestique (weg), ChronoRace, de sites van de Wereldbeker veldrijden en de Superprestige, en de Europese, Belgische en Nederlandse wielerbond (veldrijden). Weer: <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0). Parcoursen en hoogtemeters: organisaties en wielermedia. Per koers staat de bron erbij. De profielen tekenen we zelf uit die gegevens. Transfers voor 2027: wielermedia. Deze site hoort niet bij de UCI, een ploeg of een organisator.</p>
<h2 style="margin-top:28px" id="privacy">Privacy</h2><p>Deze site plaatst geen cookies en volgt je niet. Welke rensters je kiest, wat je in de rekenaar invult en welke taal je kiest, blijft op je eigen apparaat. De site staat bij GitHub Pages; GitHub kan technische gegevens zoals je IP-adres verwerken om de site te tonen en te beveiligen.</p><p>Van rensters tonen we naam, ploeg, leeftijd, uitslagen en onze eigen scores. De uitslagen zijn openbaar en gaan over hun sport.</p><p>Meld je je aan voor de nieuwsbrief, dan bewaren we je e-mailadres alleen om die te versturen. We delen het met niemand. Meld je je af, dan halen we het weg.</p><p>Klopt er iets niet, of wil je dat we gegevens aanpassen of weghalen? Mail naar <a href="mailto:ciao@koersvrouw.nl">ciao@koersvrouw.nl</a>.</p></section>`);
const fav = komend.filter(k => k.v.lijst[0]).reduce((a, k) => (a[k.v.lijst[0].naam] = (a[k.v.lijst[0].naam] || 0) + 1, a), {}), [vaakst, keer] = Object.entries(fav).sort((a, b) => b[1] - a[1])[0] || [];
const vragen = [
  ['Waarom is iemand met maar 30% kans toch de favoriet?', '<p>Omdat niemand anders een grotere kans heeft. Er starten vaak meer dan honderd rensters, en één lekke band of val kan alles omgooien. Bij 30% wint zij ongeveer drie van de tien keer. De andere zeven keer wint iemand anders.</p>'],
  ['Waarom zaten jullie ernaast?', `<p>Dat gebeurt vaak. Zelfs met de startlijst erbij won in 2026 in ${T.n - T.winnaar1} van de ${T.n} grote koersen niet onze topfavoriet. De berekening kent uitslagen, maar weet niets van ziekte, valpartijen of ploegtactiek. In elke analyse staat wat we vooraf verwachtten, dus je kunt het altijd nakijken.</p>`],
  ...(keer > 5 ? [[`Waarom staat ${vaakst} zo vaak bovenaan?`, `<p>Ze is nu de favoriet in ${keer} van de ${komend.length} koersen die nog komen. Dat komt door haar uitslagen van de laatste tijd. Of ze al die koersen ook rijdt, weten we pas als de startlijsten er zijn.</p>`]] : []),
  ['Waarom staat er een favoriet bij die niet meedoet?', '<p>Dan is de startlijst nog niet bekend. Die komt meestal pas kort voor de koers. Zodra die er is, halen we hem vanzelf op en telt alleen nog mee wie er echt start. Bij veldrijden lukt dat voor de meeste Wereldbekers, het EK, de Superprestige, het NK en het BK. Andere wedstrijden hebben nog geen lijst.</p>'],
  ['Hoe snel staat een uitslag erop?', '<p>De site kijkt zes keer per dag of de UCI nieuwe uitslagen heeft. Meestal staan ze er een paar uur na publicatie op.</p>'],
  ['Kan ik hiermee gokken?', '<p>Doe dat niet. De kansen zijn een eigen berekening, gemaakt voor het plezier van het kijken.</p>'],
  ['Kost het iets, of moet ik een account maken?', '<p>Nee. Je hebt geen account nodig en er staan geen advertenties op de site. Lees ook hoe het zit met je <a href="/uitleg.html#privacy">privacy</a>.</p>'],
  ['Kan ik de site als app gebruiken?', '<p>Ja. Open de site op je iPhone in Safari, tik op de deelknop en kies Zet op beginscherm. Op Android vind je dit in het menu van Chrome. Wat je eerder opende, werkt daarna ook zonder internet.</p>'],
];
pagina('over.html', '/over.html', 'Over De Koersvrouw: waarom deze site er is', 'Wie er achter De Koersvrouw zit, waarom de site er is, hoe je haar gebruikt en hoe AI heeft geholpen.',
  `<div class="kop b"><h1>Over De Koersvrouw</h1><p>We zeggen vooraf welke renster kan winnen, en laten achteraf eerlijk zien of dat klopte.</p></div><section class="b tekst">
<h2>Waarom deze site er is</h2><p>De koersen van de vrouwen verdienen net zoveel aandacht als die van de mannen. Daarom is er De Koersvrouw.</p><p>Van de grote koersen lees je hier wie er kans maakt, en na de finish hoe het liep. De kleinere koersen staan in de kalender, want die tellen ook mee.</p><p>Klopte een voorspelling niet? Dan staat dat er gewoon bij.</p>
<h2 class="ruim">Wie erachter zit</h2><p>De Koersvrouw is bedacht en gemaakt door Wouter, die geen koers wil missen. Vragen, tips of een fout gezien? Mail naar <a href="mailto:ciao@koersvrouw.nl">ciao@koersvrouw.nl</a>.</p>${sociaal}
<h2 class="ruim">Voor wie</h2><p><b>Voor liefhebbers</b> die de rensters al kennen en meer willen dan een podium: kansen, tijdsverschillen, scores per terrein en elke etappe apart.</p><p><b>Voor nieuwe kijkers</b> die voor de start willen weten op wie ze moeten letten. Je hoeft niets van wielrennen te weten om te beginnen.</p>
<h2 class="ruim">Wat je hier vindt</h2><ul><li><a href="/koersen.html">Koerskalender</a>: alle koersen van ${seizoen} op datum, met klasse. Van de ${K.length} WorldTour-koersen ook de kansen, het parcours en eerdere winnaressen.</li><li><a href="/uitslagen.html">Uitslagen</a>: ${grote.length} grote koersen sinds augustus 2021, elk met een analyse.</li><li><a href="/veldrijden.html">Veldrijden</a>: kalender, kansen en analyses.</li><li><a href="/ranglijst.html">Ranglijst</a>: wie is de beste, en op welk terrein? Ook <a href="/veldrijden/ranglijst.html">voor het veldrijden</a>.</li><li><a href="/voorspellen.html">Zelf voorspellen</a>: kies jouw top 3 en kijk of je het beter deed dan wij.</li></ul>
<h2 class="ruim">Zo gebruik je de site</h2><ol class="stap"><li><b>Voor de koers.</b> Open de koers in de <a href="/koersen.html">koerskalender</a>. Je ziet tien favorieten en het parcours. Tik op een renster om te zien waarom ze daar staat.</li><li><b>Kort voor de koers.</b> Kijk dan nog eens. Is de startlijst bekend, dan halen we die vanzelf op en rekenen we alleen met wie er start. Bij <a href="/voorspellen.html">Zelf voorspellen</a> kun je nog iemand wegstrepen en je eigen top 3 kiezen.</li><li><b>Tijdens een ronde.</b> Kom na een etappe terug. De gereden etappes en de tijdsverschillen tellen dan mee in de kans op de eindzege.</li><li><b>Na de koers.</b> Lees bij <a href="/uitslagen.html">Uitslagen</a> wie beter of minder reed dan verwacht, en wat dat zegt over de volgende koers.</li></ol>
<h2 class="ruim" id="ai">Gemaakt met AI</h2><p>Deze site is gebouwd met hulp van AI: Claude, van Anthropic. Het idee en de keuzes komen van Wouter. AI hielp met het programmeren, de teksten, de Engelse vertaling en het verzamelen van parcoursen en nieuws.</p><p>De kansen verzint de AI niet. Die komen uit een vaste berekening met officiële uitslagen. Ook de analyses maakt de computer met vaste regels, uit plaatsen en tijden. <a href="/uitleg.html">Lees hoe de berekening werkt</a>.</p><p>Er kunnen fouten in zitten. Zie je er een, mail dan naar <a href="mailto:ciao@koersvrouw.nl">ciao@koersvrouw.nl</a>.</p>
<h2 class="ruim">Veelgestelde vragen</h2>${vragen.map(([v, a]) => `<details class="vraag"><summary>${esc(v)}</summary>${a}</details>`).join('')}</section>`);
pagina('404.html', '', 'Pagina niet gevonden | De Koersvrouw', 'Deze pagina bestaat niet.', `<div class="kop b"><h1>Deze weg loopt dood</h1><p>De pagina bestaat niet, of je hebt geen internet en had haar nog niet eerder geopend.</p><a class="knop" href="/">Naar home</a></div><section class="b" lang="en"><h2>Page not found</h2><p>This page does not exist, or you are offline and have not opened it before.</p><a class="knop" href="/en/">Go to home</a></section>`);

const alle = [...paden, SITE + 'ranglijst.html', SITE + 'app.html'];
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...alle, ...alle.map(p => p.replace(SITE, SITE + 'en/'))].map(p => `<url><loc>${p}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);

// ---- Concepten van de nieuwsbrief, alleen in het Nederlands ----
if (TAAL === 'nl') maakNieuwsbrief({ SITE, DATA, Model, Verslag, K, KALENDER, KP, AP, grootSet, cross: ANDERS.post, vandaag, etappes, starters, naam, plekNaam, isRonde, wanneer, weer: weerRegel, esc, dag, plus, pct, slug, TER, TYPE, KLAS });

// ---- Menu in de rekenaar en de ranglijst ----
for (const [f, aan] of [['app.html', '/app.html'], ['ranglijst.html', '/ranglijst.html']]) {
  const s = readFileSync(f, 'utf8'), t = s.replace(/<!--sociaal-->.*?<!--\/sociaal-->/s, () => `<!--sociaal-->${sociaal}<!--/sociaal-->`).replace(/<nav class="tabs".*?<\/nav>/s, () => menu(aan)).replace(/<header class="merk">.*?<\/svg>(<\/a>)?(<details class="taal">.*?<\/details>)?(<a class="over".*?<\/a>)?/s, () => merk(f)).replace(/(<!--talen-->.*?<!--\/talen-->)?\n<link rel="manifest"/s, () => TALEN(f) + '\n<link rel="manifest"').replace(/<!--rang-->.*?<!--\/rang-->/s, () => `<!--rang-->${rangMenu('/ranglijst.html')}<!--/rang-->`);
  if (!t.includes(menu(aan)) || !t.includes(merk(f)) || !t.includes(TALEN(f))) throw Error('Menu niet gevonden in ' + f);
  if (t !== s) writeFileSync(f, t);
}
console.log(paden.length, 'pagina\'s,', readdirSync('analyses').length, 'analyses');
