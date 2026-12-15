/*
 * Network-first service worker for the Thorium shell.
 * Cache only successful same-origin GET responses and use the offline page
 * only when a navigation genuinely cannot reach the network.
 */
const CACHE_NAME = 'thorium-cache-v2';
const OFFLINE_URL = new URL('./offline.html', self.location.href).toString();
const PRELOAD_URLS = ['./', './offline.html', './index.html', './manifest.webmanifest'];
const BLACKLIST = ['version.json', '.php', '%7B%7Binstimage%7D%7D'];

function shouldHandle(request) {
  const url = new URL(request.url);
  return request.method === 'GET'
    && url.origin === self.location.origin
    && !BLACKLIST.some((part) => url.href.includes(part));
}

async function cacheSuccessfulResponse(request, response) {
  if (response.ok && response.type === 'basic' && !request.headers.has('range')) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    } catch {
      // A cache write failure must not turn a successful online response offline.
    }
  }
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(PRELOAD_URLS.map(async (url) => {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok) await cache.put(url, response);
      } catch {
        // A temporary network failure should not prevent the worker installing.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith('thorium-cache-') && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!shouldHandle(request)) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      return await cacheSuccessfulResponse(request, response);
    } catch {
      const cache = await caches.open(CACHE_NAME);
      const cachedResponse = await cache.match(request);
      if (cachedResponse) return cachedResponse;

      if (request.mode === 'navigate') {
        const offlinePage = await cache.match(OFFLINE_URL);
        if (offlinePage) return offlinePage;
      }

      return Response.error();
    }
  })());
});
