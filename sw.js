// Gemaakt door maak-sw.mjs. Niet met de hand aanpassen.
const C = 'koersvrouw-cd9a875f1b73', F = {"./":"77c915276576","404.html":"254b5a8517b6","analyses.js":"069ec66a0d71","app.css":"68bf450b255f","app.html":"35a46c2b8fbb","app.js":"c8770587ef70","baan.html":"11764c4bdf79","data.js":"4c12e9b5aeca","finish.js":"d6b5f8eadd96","icon-180.png":"c73f24287da3","icon-192.png":"2dafa35305c6","icon-512.png":"36159e4a91fb","icoon.svg":"cbc9657961ef","index.html":"77c915276576","kalender.js":"c630961592b0","koersen.html":"1a52ea3b2a2c","lettertypen/barlow-latin-400.woff2":"ecda3dececea","lettertypen/barlow-latin-600.woff2":"87bea23eaaae","lettertypen/barlow-latin-ext-400.woff2":"e3e71cb865bb","lettertypen/barlow-latin-ext-600.woff2":"f21603eb295a","lettertypen/condensed-latin-700.woff2":"7b0a1a64379e","lettertypen/condensed-latin-ext-700.woff2":"1968d3ed6033","manifest.webmanifest":"83891e02717f","model.js":"9d904e5943e0","nieuw.js":"6e0d1d139538","over.html":"3a54e0876248","parcours.js":"5bc8de8c4ffd","passend.js":"21e5f5602f41","rangdata.js":"5ee17382ecd8","ranglijst.html":"ef4e50b81efa","site.css":"506ad9bab844","uitleg.html":"a578e97162ee","uitslagen.html":"9bd44e758141","uitslagen.js":"d21c603a6405","veldrijden.html":"dde4d04b8a02","verslag.js":"98f11bdc3d50","weer.js":"bc9b330565ab"};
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
