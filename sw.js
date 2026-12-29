// Garde l'appli sur le téléphone pour qu'elle marche sans réseau.
// Change ce numéro à chaque modification des fichiers.
const VERSION = 'quart-heures-v2';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/core.js', 'js/band.js',
  'js/ui.js', 'js/editor.js', 'js/store.js', 'js/qr.js', 'js/pay.js', 'js/types.js', 'js/missions.js', 'js/releve.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  // On ne supprime que nos anciennes versions, pas le cache d'un autre site du même compte.
  caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('quart-heures-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c =>
    (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
