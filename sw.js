// オフラインでも開けるようにする。ネットがあれば新しいものを優先。
const C = 'solfejuku-1', FILES = ['./', 'index.html', 'css/style.css', 'js/glyphs.js', 'js/theory.js', 'js/pitch.js', 'js/staff.js', 'js/audio.js', 'js/songs.js', 'js/app.js', 'js/scorepage.js', 'js/omr.js', 'assets/hand.woff2', 'assets/maru.woff2', 'assets/maru-bold.woff2', 'assets/hand-latin.woff2', 'assets/maru-latin.woff2', 'assets/maru-bold-latin.woff2', 'assets/icon.svg', 'assets/icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('solfejuku-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error()))); });
