/* Six Days, Just Us — Offline-First Service Worker (GitHub Pages Subpath Safe) */
const CACHE_NAME = 'sdju-pwa-v10';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './assets/nyc-subway-map.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Network-first with graceful fallback for live external APIs (Open-Meteo, MTA Alerts)
  if (url.origin !== self.location.origin) {
    event.respondWith(
      fetch(req).catch(() => new Response(JSON.stringify({ offline: true }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }))
    );
    return;
  }

  // Navigation requests (including ?shortcut=today|hotel|memories): cache-first normalized to ./index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((cached) => {
        if (cached) {
          fetch(req).then((fresh) => {
            if (fresh && fresh.ok) caches.open(CACHE_NAME).then((c) => c.put('./index.html', fresh.clone()));
          }).catch(() => {});
          return cached;
        }
        return fetch(req).catch(() => caches.match('./index.html', { ignoreSearch: true }));
      })
    );
    return;
  }

  // Static app assets (icons, manifest, offline NYC subway map): cache-first
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((resp) => {
        if (resp && resp.ok && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return resp;
      });
    })
  );
});
