// Draai na elke wijziging: node maak-sw.mjs. Geeft de app een nieuw versienummer, zodat telefoons de update ophalen.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const f = [...readdirSync('.').filter(x => /\.(html|js|css|svg|png|webmanifest)$/.test(x) && x !== 'sw.js'), ...readdirSync('lettertypen').map(x => 'lettertypen/' + x)].sort();
const h = createHash('sha256'); for (const x of f) h.update(x).update(readFileSync(x));
writeFileSync('sw.js', `// Gemaakt door maak-sw.mjs. Niet met de hand aanpassen.
const C = 'velorosa-${h.digest('hex').slice(0, 12)}', F = ${JSON.stringify(['./', ...f])};
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('velorosa-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
`);
