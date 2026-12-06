/* 한강점 발주 · 오프라인 캐시 (네트워크 우선 · 오프라인일 때만 캐시) */
var CACHE = 'hangang-order-v10';
var ASSETS = ['./', './index.html', './assets/style.css?v=9', './assets/app.js?v=9', './data/items.js',
  './manifest.webmanifest', './assets/apple-touch-icon.png', './assets/icon-192.png',
  './assets/icon-512.png', './assets/icon.svg'];

/* 설치할 때도 HTTP 캐시에 남은 옛 파일을 쓰지 않고 네트워크에서 새로 받아 담는다. */
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return fetch(u, { cache: 'reload' }).then(function (r) { if (r && r.ok) return c.put(u, r); });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* index.html(페이지)·data/items.js(품목 데이터)·assets/app.js·assets/style.css 는 항상 네트워크에서 새로 받는다.
   HTTP 캐시에 남은 옛 파일(다이어트 화면 등)을 쓰지 않도록 cache: 'reload' 로 요청한다. */
function netFirst(url) {
  var p = new URL(url).pathname;
  return p.slice(-1) === '/' || /\/index\.html$/.test(p) || /\/data\/items\.js$/.test(p) ||
    /\/assets\/(app\.js|style\.css)$/.test(p);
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
