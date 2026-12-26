const CACHE_NAME = 'grafik-5b-v4.6';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './core.js',
  './app.js',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    new Promise(resolve => {
      let settled = false;
      const done = res => {
        if (!settled && res) {
          settled = true;
          resolve(res);
        }
      };

      const timer = setTimeout(() => {
        caches.match(event.request).then(cached => {
          if (cached) done(cached);
        });
      }, 1200);

      fetch(event.request)
        .then(response => {
          clearTimeout(timer);
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          }
          done(response);
        })
        .catch(() => {
          clearTimeout(timer);
          caches.match(event.request).then(cached => done(cached));
        });
    })
  );
});
