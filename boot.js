// Looks for a newer version first, so you never play an old one by accident, then starts the game. Without a connection it plays what is on the phone.
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  try {
    const S = navigator.serviceWorker; if (S) {
      const had = !!S.controller, reg = await Promise.race([S.register('sw.js', { updateViaCache: 'none' }), wait(3000)]);
      if (reg) { if (had) await Promise.race([reg.update().catch(() => { }), wait(2500)]); const w = reg.installing || reg.waiting; if (w && w.state !== 'activated') await Promise.race([new Promise(r => { w.addEventListener('statechange', () => { if (w.state === 'activated') r(); }); if (w.state === 'activated') r(); }), wait(5000)]);
        if (had && w && w.state === 'activated' && !sessionStorage.getItem('upd')) { sessionStorage.setItem('upd', '1'); location.reload(); return; } sessionStorage.removeItem('upd'); if (!S.controller) await Promise.race([new Promise(r => S.addEventListener('controllerchange', r, { once: true })), wait(1200)]); }
    }
    if (navigator.serviceWorker?.controller) for (const f of ['./', 'boot.js', 'manifest.webmanifest', 'data/load.webp', ...['barlow-latin-500', 'barlow-latin-600', 'barlow-latin-700', 'barlow-condensed-latin-500', 'barlow-condensed-latin-600', 'barlow-condensed-latin-700', 'barlow-condensed-latin-800'].map(n => 'vendor/fonts/' + n + '-normal.woff2')]) fetch(f).catch(() => { }); // so it also opens without a connection
    navigator.storage?.persist?.().catch(() => { });
  } catch { }
  import('./js/start.js');
})();
