/* 한강점 발주 · 오프라인 캐시 (네트워크 우선 · 오프라인일 때만 캐시) */
var CACHE = 'hangang-order-v7';
var ASSETS = ['./', './index.html', './assets/style.css', './assets/app.js', './data/items.js',
  './manifest.webmanifest', './assets/apple-touch-icon.png', './assets/icon-192.png',
  './assets/icon-512.png', './assets/icon.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* index.html(페이지)과 data/items.js(품목 데이터)는 항상 네트워크에서 새로 받는다.
   HTTP 캐시에 남은 옛 파일을 쓰지 않도록 cache: 'reload' 로 요청한다. */
function netFirst(url) {
  var p = new URL(url).pathname;
  return p.slice(-1) === '/' || /\/index\.html$/.test(p) || /\/data\/items\.js$/.test(p);
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  var forceReload = netFirst(req.url);
  e.respondWith(
    fetch(req, forceReload ? { cache: 'reload' } : undefined).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (r) {
        return r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined);
      });
    })
  );
});
