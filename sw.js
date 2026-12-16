/**
 * HoliBooks Service Worker
 * Provides offline support and caching for the PWA
 *
 * @version 2.1.0
 */

const STATIC_CACHE = 'holibooks-static-v2.1.0';
const DYNAMIC_CACHE = 'holibooks-dynamic-v2.1.0';
const OFFLINE_URL = '/offline.html';
// The dynamic cache holds API answers. Without a cap it would grow for the life
// of the install, so once it is full the oldest entries are evicted first.
const DYNAMIC_CACHE_LIMIT = 8;

// Everything a page needs to render, listed under the exact URL the pages
// request (including the ?v= cache-buster): a cache lookup does not ignore
// the query string, so a bare path here would never be found.
// tests/sw.test.mjs fails if a page asks for an asset that is missing here.
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/css/global.css?v=2.1.0',
  '/css/animations.css?v=2.1.0',
  '/css/reader-shell.css?v=2.1.0',
  '/css/home.css?v=2.1.0',
  '/js/utils.js?v=2.1.0',
  '/js/api-monitor.js?v=2.1.0',
  '/js/search-engine.js?v=2.1.0',
  '/js/search.js?v=2.1.0',
  '/js/bookmarks.js?v=2.1.0',
  '/js/audio-player.js?v=2.1.0',
  '/js/language-selector.js?v=2.1.0',
  '/js/reader-shell.js?v=2.1.0',
  '/religions/islam/quran.html',
  '/religions/islam/quran.css?v=2.1.0',
  '/religions/islam/quran.js?v=2.1.0',
  '/religions/christianity/bible.html',
  '/religions/christianity/bible.css?v=2.1.0',
  '/religions/christianity/bible.js?v=2.1.0',
  '/religions/hinduism/gita.html',
  '/religions/hinduism/gita.css?v=2.1.0',
  '/religions/hinduism/gita.js?v=2.1.0',
  '/religions/judaism/torah.html',
  '/religions/judaism/torah.css?v=2.1.0',
  '/religions/judaism/torah.js?v=2.1.0',
  '/religions/sikhism/gurbani.html',
  '/religions/sikhism/gurbani.css?v=2.1.0',
  '/religions/sikhism/gurbani.js?v=2.1.0',
  '/religions/buddhism/tripitaka.html',
  '/religions/buddhism/tripitaka.css?v=2.1.0',
  '/religions/buddhism/dhammapada-data.js?v=2.1.0',
  '/religions/buddhism/tripitaka.js?v=2.1.0'
];

// Scripture APIs whose responses are kept for offline re-reading.
// vedicscriptures.github.io is left out on purpose: its responses are 16-100 KB
// per verse and the Gita reader keeps its own compact per-chapter cache.
const API_HOSTS = [
  'api.alquran.cloud',
  'cdn.jsdelivr.net',
  'api.gurbaninow.com'
];

// Install event - cache the app shell
self.addEventListener('install', (event) => {
  // No catch here: if any file cannot be cached the install fails and the
  // browser retries later, instead of activating a half-cached worker.
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames
          .filter((cacheName) => cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE)
          .map((cacheName) => caches.delete(cacheName))
      ))
      // Open tabs are taken over but not reloaded: pages are fetched
      // network-first, so the next navigation picks up a new deployment
      // without discarding the reader's place or stopping audio.
      .then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache or network
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Skip chrome-extension and other non-http(s) requests
  if (!url.protocol.startsWith('http')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
  } else if (API_HOSTS.includes(url.hostname)) {
    event.respondWith(networkFirst(request));
  } else if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(request, event));
  }
  // Anything else (fonts, audio, the Gita API) goes straight to the network.
});

/**
 * Pages: network first, so a new deployment is seen as soon as the device is
 * online. Offline, fall back to the cached page - ignoring the query string,
 * because readers are opened as quran.html?surah=2 but cached as quran.html -
 * and finally to the offline page.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function handleNavigation(request) {
  try {
    return await fetch(request);
  } catch (error) {
    return (await caches.match(request))
      || (await caches.match(request, { ignoreSearch: true }))
      || (await caches.match(OFFLINE_URL))
      || Response.error();
  }
}

/**
 * Same-origin assets: serve the cached copy and refresh it in the background;
 * fetch and cache on a miss.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
function isCacheableResponse(response) {
  return Boolean(response && response.ok && response.status !== 206 && response.type !== 'opaque');
}

// Serialize dynamic cache evictions + puts so concurrent API responses cannot
// race past DYNAMIC_CACHE_LIMIT.
let dynamicWriteQueue = Promise.resolve();

function enqueueDynamicCacheWrite(cache, request, responseClone) {
  const task = dynamicWriteQueue.then(async () => {
    await trimCache(cache, DYNAMIC_CACHE_LIMIT - 1);
    await cache.put(request, responseClone);
  });
  dynamicWriteQueue = task.catch(() => {});
  return task;
}

async function cacheFirst(request, event) {
  const cached = await caches.match(request);

  if (cached) {
    const revalidate = fetch(request)
      .then((response) => {
        if (isCacheableResponse(response)) {
          return caches.open(STATIC_CACHE).then((cache) => cache.put(request, response));
        }
      })
      .catch(() => {});

    if (event && typeof event.waitUntil === 'function') {
      event.waitUntil(revalidate);
    }

    return cached;
  }

  try {
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      try {
        const cache = await caches.open(STATIC_CACHE);
        await cache.put(request, response.clone());
      } catch {
        // Quota or storage write failure: still return the fetched response.
      }
    }
    return response;
  } catch (error) {
    return Response.error();
  }
}

/**
 * API calls: network first, fall back to the last cached answer.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function networkFirst(request) {
  const cache = await caches.open(DYNAMIC_CACHE);

  try {
    const networkResponse = await fetch(request);
    if (isCacheableResponse(networkResponse)) {
      // Make room before writing: at quota the put rejects before a later trim
      // could evict anything. Serializing writes prevents concurrent requests
      // from bypassing DYNAMIC_CACHE_LIMIT.
      try {
        await enqueueDynamicCacheWrite(cache, request, networkResponse.clone());
      } catch {
        // Quota or serialization failure: the response is still served.
      }
    }
    return networkResponse;
  } catch (error) {
    return (await cache.match(request)) || Response.error();
  }
}

/**
 * Keep the dynamic cache bounded: drop the oldest entries beyond the limit.
 * Cache.keys() returns Requests in insertion order, so the first keys are the
 * oldest answers.
 * @param {Cache} cache
 * @param {number} [limit] keep at most this many entries; callers about to
 *   insert pass one less than the cap so the write lands within the bound.
 * @returns {Promise<void>}
 */
async function trimCache(cache, limit = DYNAMIC_CACHE_LIMIT) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - limit; i++) {
    await cache.delete(keys[i]);
  }
}

// Handle messages from the main thread
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});

// Background sync for offline actions (future enhancement)
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-bookmarks') {
    event.waitUntil(syncBookmarks());
  }
});

async function syncBookmarks() {
  // Future: Sync bookmarks when back online
  console.log('[SW] Syncing bookmarks...');
}

function resolveSafeNotificationUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return '/';
  }
  const trimmed = rawUrl.trim();
  // Reject protocol-relative URLs and non-http(s) schemes (e.g. javascript:, data:)
  if (trimmed.startsWith('//')) {
    return '/';
  }
  try {
    const parsed = new URL(trimmed, self.location.origin);
    if (parsed.origin !== self.location.origin) {
      return '/';
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '/';
    }
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return '/';
  }
}

// Push notifications (future enhancement)
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let data;
  try {
    data = event.data.json();
  } catch {
    const fallbackText = typeof event.data.text === 'function' ? event.data.text() : '';
    data = { title: 'HoliBooks', body: String(fallbackText || '') };
  }
  if (!data || typeof data !== 'object') return;
  event.waitUntil(
    self.registration.showNotification(String(data.title || 'HoliBooks'), {
      body: String(data.body || ''),
      icon: '/assets/icons/icon-192.png',
      badge: '/assets/icons/icon-192.png',
      data: data.data && typeof data.data === 'object' ? data.data : {}
    })
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const safeUrl = resolveSafeNotificationUrl(event.notification?.data?.url);
  event.waitUntil(
    clients.openWindow(safeUrl)
  );
});
