// The Truthsayer service worker (v6.2)
// Strategy:
//   index.html / navigations / sw-register.js : stale-while-revalidate (instant load, refreshed in background).
//   version.json, sw.js, cross-origin (Firebase, audio), non-GET, Range : not intercepted (always network).
//   everything else (icons, images, manifest) : cache-first.
// Update path: this worker does NOT skipWaiting. The page checks version.json on load and shows an
// "Update" bar; that button clears caches + unregisters workers and reloads (hard refresh).
// Kill switches: add ?nosw=1 to any URL (bypasses this worker and purges it), or set
// {"killSW": true} in version.json (the page purges workers and caches for that session).
const CACHE_VERSION = 'truthsayer-v6.2';
const SCOPE = self.registration.scope;               // e.g. https://host/truthsayer/  (no hardcoded paths)
const INDEX = new URL('index.html', SCOPE).href;
const MAX_STALE_MS = 3 * 24 * 60 * 60 * 1000;        // a cached page older than this is not served without trying the network first
const PRECACHE = ['index.html', 'sw-register.js', 'manifest.json', 'icon.png', 'icon-96.png', 'icon-192.png', 'logo-dashboard.webp']
  .map(p => new URL(p, SCOPE).href);
const SWR_PATHS = [INDEX, new URL('sw-register.js', SCOPE).href];

self.addEventListener('install', e => {
  // Tolerant: one failed/missing file must not block installation.
  e.waitUntil(caches.open(CACHE_VERSION).then(cache =>
    Promise.all(PRECACHE.map(u => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})))
  ));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isFresh(res) {
  const d = res && res.headers.get('date');
  if (!d) return true;
  const t = Date.parse(d);
  return isNaN(t) || (Date.now() - t) < MAX_STALE_MS;
}

function revalidate(key, req) {
  // no-cache forces a conditional request, so GitHub Pages' max-age=600 cannot hand back a stale copy
  return fetch(req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok && res.status === 200) {
      const clone = res.clone();
      caches.open(CACHE_VERSION).then(c => c.put(key, clone)).catch(() => {});
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return;
  if (url.searchParams.has('nosw')) return;                       // kill switch: straight to network
  if (url.href.startsWith(SCOPE) === false) return;
  if (/\/(version\.json|sw\.js)$/.test(url.pathname)) return;     // always network

  const isNav = req.mode === 'navigate';
  const clean = url.origin + url.pathname;
  const key = isNav ? INDEX : clean;
  if (isNav || SWR_PATHS.includes(clean)) {
    // Navigations inside the scope are all the same single-page app.
    e.respondWith((async () => {
      const cached = await caches.match(key);
      const net = revalidate(key, isNav ? new Request(INDEX) : req);
      if (cached && isFresh(cached)) {
        e.waitUntil(net.catch(() => {}));
        return cached;
      }
      try { return await net; }
      catch (err) { if (cached) return cached; throw err; }
    })());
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
