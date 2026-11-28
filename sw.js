const CACHE_NAME = 'alch-sort-shell-v1.6.0';
const APP_FILES = ['./', './index.html', './version.json', './previous/index.html'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('alch-sort-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  const url = new URL(request.url);
  const isVersionFile = url.pathname.endsWith('/version.json');
  const isNavigation = request.mode === 'navigate';

  if (isNavigation || isVersionFile) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetch(request, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          const cacheKey = isNavigation ? new URL('./index.html', self.registration.scope).href : request;
          await cache.put(cacheKey, fresh.clone());
        }
        return fresh;
      } catch (error) {
        const cached = await cache.match(request, { ignoreSearch: true }) ||
          (isNavigation ? await cache.match('./index.html') : null);
        if (cached) return cached;
        return new Response('This page is not available offline yet. Open the game once while online, then try again.', {
          status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const fresh = await fetch(request);
      if (fresh && fresh.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, fresh.clone());
      }
      return fresh;
    } catch (error) {
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
