// Draai na elke wijziging: node maak-sw.mjs. Geeft de app een nieuw versienummer, zodat telefoons de update ophalen.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const f = [...readdirSync('.').filter(x => /\.(html|js|css|svg|png|webmanifest)$/.test(x) && x !== 'sw.js' && x !== 'deelbeeld.png'), ...readdirSync('lettertypen').map(x => 'lettertypen/' + x)].sort();
const kort = b => createHash('sha256').update(b).digest('hex').slice(0, 12);
const v = { './': kort(readFileSync('index.html')) }; for (const x of f) v[x] = kort(readFileSync(x));
writeFileSync('sw.js', `// Gemaakt door maak-sw.mjs. Niet met de hand aanpassen.
const C = 'koersvrouw-${kort(JSON.stringify(v) + 2)}', F = ${JSON.stringify(v)};
// Alleen gewijzigde bestanden downloaden; de rest komt uit de vorige versie
async function vul() {
  const c = await caches.open(C), oud = await caches.open((await caches.keys()).filter(k => /^(koersvrouw|velorosa)-/.test(k) && k !== C).pop() || C), w = await oud.match('versies'), v = w ? await w.json() : {};
  await Promise.all(Object.keys(F).map(async u => { const r = v[u] === F[u] && await oud.match(u); return r ? c.put(u, r) : c.add(new Request(u, { cache: 'reload' })); }));
  await c.put('versies', new Response(JSON.stringify(F)));
}
self.addEventListener('install', e => e.waitUntil(vul().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^(koersvrouw|velorosa)-/.test(x) && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Koers- en analysepagina's: altijd de nieuwste, en zonder internet de versie die je eerder opende
// Wie Engels leest, krijgt ook de Engelse rekenaar en ranglijst mee voor gebruik zonder internet
async function los(q) {
  const c = await caches.open('paginas'), en = new URL(q.url).pathname.startsWith('/en/');
  try { const r = await fetch(q); if (r.ok) { c.put(q, r.clone()); if (en && q.mode === 'navigate') c.addAll(['data', 'parcours', 'model', 'verslag'].map(x => '/en/' + x + '.js').concat('/en/app.html', '/en/ranglijst.html', '/en/')).catch(() => {}); } return r; }
  catch (e) { const r = await c.match(q, { ignoreSearch: true }); if (r) return r; if (q.mode === 'navigate') return caches.match('404.html'); throw e; }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || los(e.request)));
});
`);
