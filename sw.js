/* Offline-Cache. Nach Änderungen an Dateien die Versionsnummer erhöhen.
   Seiten, Skripte und Stile kommen immer zuerst frisch aus dem Netz (nur offline aus dem Cache),
   damit nie alte und neue Dateien gemischt werden. Bilder und Schriften kommen aus dem Cache. */
const VERSION = 'mona-v26';
const FILES = [
  './', 'index.html', 'impressum.html', 'datenschutz.html', 'manifest.webmanifest',
  'css/style.css', 'js/content.js', 'js/games.js', 'js/training.js', 'js/wortschatz.js', 'js/app.js',
  'fonts/nunito-latin-800-normal.woff2', 'fonts/nunito-latin-900-normal.woff2',
  'fonts/nunito-sans-latin-400-normal.woff2', 'fonts/nunito-sans-latin-700-normal.woff2',
  'favicon.ico', 'img/favicon-32.png', 'img/apple-touch-icon.png', 'img/icon-192.png', 'img/hansaneuron-logo.png', 'img/icon-512.png', 'img/mona-face.webp', 'img/mona-welcome.webp', 'img/mona-clap.webp',
  'img/mona-think.webp', 'img/mona-point.webp', 'img/mona-read.webp', 'img/mona-tablet.webp',
  'img/scene-board.webp', 'img/scene-group.webp', 'img/scene-tutor.webp', 'img/scene-cert.webp'
];
/* cache: 'reload' umgeht den Browser-Cache, sonst landen beim Update evtl. alte Dateien im neuen Cache */
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const fresh = req => req.mode === 'navigate' || /\.(html|js|css|json|webmanifest)$/.test(new URL(req.url).pathname);
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/audio\/[^/]+\.mp3$/.test(new URL(req.url).pathname)) return; /* Audio lädt der Browser selbst (Teil-Anfragen) */
  const store = res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; };
  if (fresh(req)) {
    e.respondWith(fetch(req, {cache: 'no-cache'}).then(store).catch(() => caches.match(req, {ignoreSearch: true}).then(hit => hit || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(store)));
});
