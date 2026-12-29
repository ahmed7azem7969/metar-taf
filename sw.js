/* sw.js — app shell cache. Weather calls always go to the network. */
var VERSION = 'metar-taf-v2';
var SHELL = [
  './',
  'index.html',
  'styles.css',
  'fonts.css',
  'core.js',
  'app.js',
  'views.js',
  'airports-data.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'fonts/ibm-plex-sans-arabic-400-arabic.woff2',
  'fonts/ibm-plex-sans-arabic-500-arabic.woff2',
  'fonts/ibm-plex-sans-arabic-600-arabic.woff2',
  'fonts/ibm-plex-sans-arabic-700-arabic.woff2',
  'fonts/ibm-plex-sans-arabic-400-latin.woff2',
  'fonts/ibm-plex-mono-400-latin.woff2'
];

var API_HOSTS = ['metar.vatsim.net', 'r.jina.ai', 'aviationweather.gov'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () { }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (API_HOSTS.indexOf(url.hostname) > -1) return;           // live weather: network only
  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
