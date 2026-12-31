// Gemaakt door maak-sw.mjs. Niet met de hand aanpassen.
const C = 'velorosa-4002ffba0b72', F = ["./","analyses.js","app.css","app.js","data.js","icon-180.png","icon-192.png","icon-512.png","icoon.svg","index.html","lettertypen/barlow-latin-400.woff2","lettertypen/barlow-latin-600.woff2","lettertypen/barlow-latin-ext-400.woff2","lettertypen/barlow-latin-ext-600.woff2","lettertypen/condensed-latin-700.woff2","lettertypen/condensed-latin-ext-700.woff2","manifest.webmanifest","model.js","nieuw.js","parcours.js","passend.js","rangdata.js","ranglijst.html","uitslagen.js","verslag.js","weer.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('velorosa-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
