/*
 * FastShopping storefront service worker — conservative offline shell.
 * Strategy:
 *   - Static build assets + same-origin images/icons: cache-first (immutable).
 *   - Navigations: network-first, fall back to last cached page, then /offline.
 *   - API/checkout/auth: never intercepted (must stay online-consistent).
 */
const VERSION = 'v1';
const STATIC_CACHE = `fs-static-${VERSION}`;
const PAGE_CACHE = `fs-pages-${VERSION}`;
const OFFLINE_URL = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(PAGE_CACHE).then((cache) => cache.add(OFFLINE_URL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== STATIC_CACHE && k !== PAGE_CACHE).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname === '/icon.svg' ||
    url.pathname.startsWith('/images/')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache dynamic/commerce/auth surfaces (shared-device privacy).
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/produtos') ||
    url.pathname.startsWith('/carrinho') ||
    url.pathname.startsWith('/checkout') ||
    url.pathname.startsWith('/minha-conta') ||
    url.pathname.startsWith('/login') ||
    url.pathname.startsWith('/cadastro') ||
    url.pathname.startsWith('/favoritos') ||
    url.pathname.startsWith('/auth/')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches
              .open(PAGE_CACHE)
              .then((cache) => cache.put(request, copy))
              .then(trimPageCache);
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match(OFFLINE_URL))
        )
    );
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            return response;
          })
      )
    );
  }
});

// Keep the page cache bounded (simple FIFO trim).
const PAGE_CACHE_MAX = 20;
async function trimPageCache() {
  const cache = await caches.open(PAGE_CACHE);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - PAGE_CACHE_MAX; i++) {
    await cache.delete(keys[i]);
  }
}
self.addEventListener('message', (event) => {
  if (event.data === 'fs-trim-pages') event.waitUntil(trimPageCache());
});
