// Gemaakt door maak-sw.mjs. Niet met de hand aanpassen.
const C = 'koersvrouw-fba4d0350454', F = {"./":"29a3d459f69e","404.html":"254b5a8517b6","analyses.js":"069ec66a0d71","app.css":"68bf450b255f","app.html":"a8013c841dd3","app.js":"c8770587ef70","baan.html":"fc0a922669e7","bmx.html":"f87320b8d03c","data.js":"3547f647d0be","finish.js":"d6b5f8eadd96","icon-180.png":"c73f24287da3","icon-192.png":"2dafa35305c6","icon-512.png":"36159e4a91fb","icoon.svg":"cbc9657961ef","index.html":"29a3d459f69e","kalender.js":"c630961592b0","koersen.html":"9596a6505b70","lettertypen/barlow-latin-400.woff2":"ecda3dececea","lettertypen/barlow-latin-600.woff2":"87bea23eaaae","lettertypen/barlow-latin-ext-400.woff2":"e3e71cb865bb","lettertypen/barlow-latin-ext-600.woff2":"f21603eb295a","lettertypen/condensed-latin-700.woff2":"7b0a1a64379e","lettertypen/condensed-latin-ext-700.woff2":"1968d3ed6033","manifest.webmanifest":"83891e02717f","model.js":"9d904e5943e0","mountainbike.html":"b7b4aecc859e","nieuw.js":"6e0d1d139538","over.html":"20e6bd6f1a7d","parcours.js":"5bc8de8c4ffd","passend.js":"21e5f5602f41","rangdata.js":"febb5121993e","ranglijst.html":"ef4e50b81efa","site.css":"df7520d389fa","startlijsten.js":"8340bad593c5","uitleg.html":"9cac649b5ad9","uitslagen.html":"d781f4d381b6","uitslagen.js":"d21c603a6405","veldrijden.html":"e030fcbabae6","verslag.js":"98f11bdc3d50","weer.js":"bc9b330565ab"};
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
