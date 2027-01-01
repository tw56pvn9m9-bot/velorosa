// Gemaakt door maak-sw.mjs. Niet met de hand aanpassen.
const C = 'koersvrouw-e878bef4c30c', F = {"./":"5f9aa17727fe","404.html":"f03bec31e9ed","analyses.js":"069ec66a0d71","app.css":"a839328cca4a","app.html":"6c5756ec8502","app.js":"c8770587ef70","data.js":"3eca7c9128a1","finish.js":"d6b5f8eadd96","icon-180.png":"c73f24287da3","icon-192.png":"2dafa35305c6","icon-512.png":"36159e4a91fb","icoon.svg":"cbc9657961ef","index.html":"5f9aa17727fe","koersen.html":"01d41a6cb687","lettertypen/barlow-latin-400.woff2":"ecda3dececea","lettertypen/barlow-latin-600.woff2":"87bea23eaaae","lettertypen/barlow-latin-ext-400.woff2":"e3e71cb865bb","lettertypen/barlow-latin-ext-600.woff2":"f21603eb295a","lettertypen/condensed-latin-700.woff2":"7b0a1a64379e","lettertypen/condensed-latin-ext-700.woff2":"1968d3ed6033","manifest.webmanifest":"83891e02717f","model.js":"9d904e5943e0","nieuw.js":"6e0d1d139538","over.html":"8e20219f0ac5","parcours.js":"ef4c625e5874","passend.js":"21e5f5602f41","rangdata.js":"5ee17382ecd8","ranglijst.html":"fc0607ae00ff","site.css":"2c90483788a5","uitleg.html":"eedbb876bb38","uitslagen.html":"2ce5733f3fc0","uitslagen.js":"d21c603a6405","verslag.js":"98f11bdc3d50","weer.js":"bc9b330565ab"};
// Alleen gewijzigde bestanden downloaden; de rest komt uit de vorige versie
async function vul() {
  const c = await caches.open(C), oud = await caches.open((await caches.keys()).filter(k => /^(koersvrouw|velorosa)-/.test(k) && k !== C).pop() || C), w = await oud.match('versies'), v = w ? await w.json() : {};
  await Promise.all(Object.keys(F).map(async u => { const r = v[u] === F[u] && await oud.match(u); return r ? c.put(u, r) : c.add(new Request(u, { cache: 'reload' })); }));
  await c.put('versies', new Response(JSON.stringify(F)));
}
self.addEventListener('install', e => e.waitUntil(vul().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^(koersvrouw|velorosa)-/.test(x) && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Koers- en analysepagina's: altijd de nieuwste, en zonder internet de versie die je eerder opende
async function los(q) {
  const c = await caches.open('paginas');
  try { const r = await fetch(q); if (r.ok) c.put(q, r.clone()); return r; }
  catch (e) { const r = await c.match(q, { ignoreSearch: true }); if (r) return r; if (q.mode === 'navigate') return caches.match('404.html'); throw e; }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || los(e.request)));
});
