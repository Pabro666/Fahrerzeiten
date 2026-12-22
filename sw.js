/* Service Worker: macht das Programm als Edge-App installierbar und ohne Internet startbar.
   Es werden nur Programmdateien gespeichert, niemals Fahrerzeiten oder Löhne. */
const CACHE = 'fahrerzeiten-app';
const FILES = ['./', './index.html', './manifest.json', './auto-192.png', './auto-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const nav = e.request.mode === 'navigate';
  if (!nav && !FILES.some(f => new URL(f, self.registration.scope).pathname === url.pathname)) return;
  const key = nav ? './' : e.request;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })
    .then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return r; })
    .catch(() => caches.open(CACHE).then(c => c.match(key)).then(r => r || Response.error())));
});
