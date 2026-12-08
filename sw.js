/* Offline-Cache. Nach Änderungen an Dateien die Versionsnummer erhöhen, damit Handys die neue Version laden. */
const VERSION = 'mona-v13';
const FILES = [
  './', 'index.html', 'impressum.html', 'datenschutz.html', 'manifest.webmanifest',
  'css/style.css', 'js/content.js', 'js/games.js', 'js/training.js', 'js/app.js',
  'fonts/nunito-latin-800-normal.woff2', 'fonts/nunito-latin-900-normal.woff2',
  'fonts/nunito-sans-latin-400-normal.woff2', 'fonts/nunito-sans-latin-700-normal.woff2',
  'favicon.ico', 'img/favicon-32.png', 'img/apple-touch-icon.png', 'img/icon-192.png', 'img/hansaneuron-logo.png', 'img/icon-512.png', 'img/mona-face.webp', 'img/mona-welcome.webp', 'img/mona-clap.webp',
  'img/mona-think.webp', 'img/mona-point.webp', 'img/mona-read.webp', 'img/mona-tablet.webp',
  'img/scene-board.webp', 'img/scene-group.webp', 'img/scene-tutor.webp', 'img/scene-cert.webp'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => {
    const net = fetch(e.request).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
