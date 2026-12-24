// Najva web: the app itself is kept for offline use; each supplication is kept once it has been opened.
const SHELL = 'najva-shell-v7', PACKS = 'najva-packs-v1';
const FILES = ['./', 'index.html', 'web/style.css', 'web/app.js', 'web/manifest.webmanifest',
  'web/fonts/Vazirmatn-Regular.ttf', 'web/fonts/Vazirmatn-Bold.ttf', 'web/fonts/ScheherazadeNew-Regular.ttf', 'web/fonts/NotoNastaliqUrdu.ttf',
  ...['dawn', 'morning', 'noon', 'afternoon', 'sunset', 'night'].map(n => `web/img/sky_${n}.jpg`),
  ...['kumayl', 'tawassul', 'ashura', 'zarrab', 'names'].map(n => `web/img/cover_${n}.jpg`),
  'web/img/icon_qibla.jpg', 'web/img/icon_tasbih.jpg', 'web/img/bead_wood.png', 'web/img/bead_turquoise.png',
  'web/img/compass_dial.jpg', 'web/img/paper_light.jpg', 'web/img/paper_dark.jpg', 'web/img/icon-180.png', 'web/img/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== PACKS).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/packs/')) {
    // Large recordings: from the phone once kept, otherwise download and keep.
    e.respondWith(caches.open(PACKS).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  // The app: show the kept copy at once, refresh it in the background so updates arrive by themselves.
  e.respondWith(caches.open(SHELL).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
