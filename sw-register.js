// Registers the service worker. Kill switch: open the app with ?nosw=1 to purge the
// worker and caches and run without a worker for this browser session.
(function () {
  if (!('serviceWorker' in navigator)) return;
  var store = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
                set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  function purge() {
    return navigator.serviceWorker.getRegistrations()
      .then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })
      .then(function () { return window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : null; });
  }
  if (/[?&]nosw(=|&|$)/.test(location.search)) {
    store.set('TS_nosw', '1');
    purge().catch(function () {}).then(function () {
      var u = new URL(location.href); u.searchParams.delete('nosw');
      location.replace(u.toString());
    });
    return;
  }
  if (store.get('TS_nosw')) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { scope: './' })
      .catch(function (err) { console.log('SW registration failed:', err); });
  });
})();
