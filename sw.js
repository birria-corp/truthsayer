const CACHE_VERSION = 'truthsayer-v5.8';
const NETWORK_FIRST = ['index.html', 'version.json', 'sw.js'];
const PRECACHE = [
  '/truthsayer/',
  '/truthsayer/index.html',
  '/truthsayer/manifest.json',
  '/truthsayer/icon.png',
  '/truthsayer/logo-dashboard.jpg'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_VERSION).then(cache => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);

  // Only handle same-origin GETs. Firestore, Storage audio (range requests),
  // Auth and the Firebase SDK CDN go straight to the network.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  const isNetworkFirst = NETWORK_FIRST.some(f => url.pathname.endsWith(f))
    || url.pathname === '/truthsayer/'
    || url.pathname === '/truthsayer';

  if (isNetworkFirst) {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(res => {
          if (res.ok && !url.search) {
            const clone = res.clone();
            caches.open(CACHE_VERSION).then(c => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      if (res.ok && res.status === 200) {
        const clone = res.clone();
        caches.open(CACHE_VERSION).then(c => c.put(req, clone)).catch(() => {});
      }
      return res;
    }))
  );
});
