// Gemaakt door maak-sw.mjs. Niet met de hand aanpassen.
const C = 'velorosa-78bee685daed', F = {"./":"a7051a0bf8f1","analyses.js":"d2daeadfc11a","app.css":"7b7ed1b0447f","app.js":"c8770587ef70","data.js":"29df1fb436f5","icon-180.png":"c73f24287da3","icon-192.png":"2dafa35305c6","icon-512.png":"36159e4a91fb","icoon.svg":"3034fa46c3c7","index.html":"a7051a0bf8f1","lettertypen/barlow-latin-400.woff2":"ecda3dececea","lettertypen/barlow-latin-600.woff2":"87bea23eaaae","lettertypen/barlow-latin-ext-400.woff2":"e3e71cb865bb","lettertypen/barlow-latin-ext-600.woff2":"f21603eb295a","lettertypen/condensed-latin-700.woff2":"7b0a1a64379e","lettertypen/condensed-latin-ext-700.woff2":"1968d3ed6033","manifest.webmanifest":"c20769313986","model.js":"821c44619190","nieuw.js":"6e0d1d139538","parcours.js":"ef4c625e5874","passend.js":"21e5f5602f41","rangdata.js":"188c5aa784b4","ranglijst.html":"aa6e8fe52485","uitslagen.js":"d21c603a6405","verslag.js":"0e4a21c81fcf","weer.js":"bc9b330565ab"};
// Alleen gewijzigde bestanden downloaden; de rest komt uit de vorige versie
async function vul() {
  const c = await caches.open(C), oud = await caches.open((await caches.keys()).filter(k => k.startsWith('velorosa-') && k !== C).pop() || C), w = await oud.match('versies'), v = w ? await w.json() : {};
  await Promise.all(Object.keys(F).map(async u => { const r = v[u] === F[u] && await oud.match(u); return r ? c.put(u, r) : c.add(new Request(u, { cache: 'reload' })); }));
  await c.put('versies', new Response(JSON.stringify(F)));
}
self.addEventListener('install', e => e.waitUntil(vul().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('velorosa-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
