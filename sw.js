const CACHE_NAME = 'grafik-5b-v5.1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './core.js',
  './app.js',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          caches.match(event.request).then((cached) => {
            if (cached) resolve(cached);
          });
        }
      }, 1200);

      fetch(event.request)
        .then((response) => {
          clearTimeout(timer);
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          if (!settled) {
            settled = true;
            resolve(response);
          }
        })
        .catch(() => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            caches.match(event.request).then((cached) => resolve(cached));
          }
        });
    })
  );
});
