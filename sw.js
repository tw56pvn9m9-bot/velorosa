// Gemaakt door maak-sw.mjs. Niet met de hand aanpassen.
const C = 'koersvrouw-62201e958344', F = {"./":"db1fdea772e9","404.html":"62aabf0fd4a4","analyses.js":"069ec66a0d71","app.css":"4f3eb05dfaa8","app.html":"3f08c5ff06a4","app.js":"4d0ac326a9de","data.js":"1bf9892e5a6e","finish.js":"d6b5f8eadd96","icon-180.png":"c73f24287da3","icon-192.png":"2dafa35305c6","icon-512.png":"36159e4a91fb","icoon.svg":"cbc9657961ef","index.html":"db1fdea772e9","kalender.js":"c630961592b0","koersen.html":"dc626ebb85e0","lettertypen/barlow-latin-400.woff2":"ecda3dececea","lettertypen/barlow-latin-600.woff2":"87bea23eaaae","lettertypen/barlow-latin-ext-400.woff2":"e3e71cb865bb","lettertypen/barlow-latin-ext-600.woff2":"f21603eb295a","lettertypen/condensed-latin-700.woff2":"7b0a1a64379e","lettertypen/condensed-latin-ext-700.woff2":"1968d3ed6033","manifest.webmanifest":"83891e02717f","model.js":"9d904e5943e0","mountainbike.html":"9f80e50b4075","nieuw.js":"6e0d1d139538","over.html":"232428730bc5","parcours.js":"5bc8de8c4ffd","passend.js":"21e5f5602f41","profiel.js":"b0d87176d1e4","profielen.js":"a8ed4fc01035","rangdata.js":"df54d0f16f97","ranglijst.html":"2b071f026f55","site.css":"775652b47a30","startlijsten.js":"8340bad593c5","uitleg.html":"3ac0d584c956","uitslagen.html":"2a97f7bb9aaa","uitslagen.js":"d21c603a6405","veldrijden.html":"e71c27ef5927","verslag.js":"98f11bdc3d50","weer.js":"bc9b330565ab"};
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
