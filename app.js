// Offline gebruik en updates. Staat er een nieuwe versie klaar, dan verschijnt een knop om die te laden.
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
  });
}

