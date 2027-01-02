// Offline gebruik en updates. Een nieuwe versie (bijvoorbeeld met nieuwe uitslagen) laadt vanzelf
// zodra je de app even weglegt. Wil je haar meteen, dan is er een knop. Half ingevulde velden blijven staan.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('/sw.js').then(r => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || document.querySelector('.nieuw')) return;
    const b = document.createElement('button');
    b.className = 'nieuw'; b.textContent = document.documentElement.lang === 'en' ? 'New version ready. Tap to load' : 'Nieuwe versie klaar. Tik om te laden'; b.onclick = () => location.reload();
    document.body.append(b);
    const bezig = () => [...document.querySelectorAll('textarea,input:not([type=checkbox]):not([type=radio]):not([type=file])')].some(x => x.value !== x.defaultValue);
    document.addEventListener('visibilitychange', () => { if (document.hidden && !bezig()) location.reload(); });
  });
}

// Taalkeuze: onthouden, en op dezelfde plek in de andere taal uitkomen
document.addEventListener('click', e => {
  const d = document.querySelector('.taal'), a = e.target.closest('.taal a');
  if (a) { try { localStorage.taal = a.dataset.taal; } catch {} a.hash = location.hash; }
  else if (d && d.open && !d.contains(e.target)) d.open = false;
});
