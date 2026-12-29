const CACHE_NAME = 'alwah-pwa-v17';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['/', '/manifest.webmanifest', '/favicon.svg']).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET' ||
    url.pathname.startsWith('/api/') ||
    url.protocol === 'ws:' ||
    url.protocol === 'wss:'
  ) {
    return;
  }

  // Never cache HTML returned for an image/asset path
  const isImagePath = /\.(png|jpe?g|webp|svg|gif)$/i.test(url.pathname);

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        const badImageFallback = isImagePath && ct.includes('text/html');
        if (res && res.status === 200 && res.type === 'basic' && !badImageFallback) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || (isImagePath ? Response.error() : caches.match('/'))))
  );
});
