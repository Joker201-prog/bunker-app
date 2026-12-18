// VERSION и ASSETS формируются при сборке. Обновление ждёт закрытия текущей партии.
const prefix = 'ubezhishe-web-';
const cacheName = prefix + VERSION;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(ASSETS.map(path => new Request(path, { cache: 'reload' })))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = /^\/play\/?$/.test(url.pathname) ? '/play' : url.pathname;
  if (!ASSETS.includes(path)) return;
  event.respondWith(caches.match(path, { cacheName }).then(cached => cached || fetch(req)));
});
