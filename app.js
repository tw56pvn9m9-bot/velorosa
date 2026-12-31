// Offline gebruik en updates. Een nieuwe versie (bijvoorbeeld met nieuwe uitslagen) laadt vanzelf
// zodra je de app even weglegt. Wil je haar meteen, dan is er een knop. Half ingevulde velden blijven staan.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || document.querySelector('.nieuw')) return;
    const b = document.createElement('button');
    b.className = 'nieuw'; b.textContent = 'Nieuwe versie klaar. Tik om te laden'; b.onclick = () => location.reload();
    document.body.append(b);
    const bezig = () => [...document.querySelectorAll('textarea,input:not([type=checkbox]):not([type=radio]):not([type=file])')].some(x => x.value !== x.defaultValue);
    document.addEventListener('visibilitychange', () => { if (document.hidden && !bezig()) location.reload(); });
  });
}

