/* Recipe Book service worker.
   BUILD must be bumped on every release: it is what makes the browser
   treat this file as changed, install a fresh copy and drop the old cache. */
var BUILD = "1.0.28";
var SHELL = "shell-" + BUILD;
var RUNTIME = "runtime-" + BUILD;

var PRECACHE = [
  "./",
  "index.html",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(SHELL).then(function (c) {
      // addAll fails the whole install if one file 404s, so add them one by one.
      return Promise.all(PRECACHE.map(function (u) {
        return c.add(new Request(u, { cache: "reload" })).catch(function () {});
      }));
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== SHELL && k !== RUNTIME) return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("message", function (e) {
  if (e.data === "skip-waiting") self.skipWaiting();
  if (e.data === "build" && e.source) e.source.postMessage({ build: BUILD });
  if (e.data === "refresh-shell") {
    e.waitUntil(caches.open(SHELL).then(function (c) {
      return Promise.all(PRECACHE.map(function (u) {
        return c.add(new Request(u, { cache: "reload" })).catch(function () {});
      }));
    }));
  }
});

function isFontHost(url) {
  return url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  // Fonts come from Google. Serve the cached copy at once, refresh it quietly
  // in the background, so the app keeps its typefaces with no signal.
  if (isFontHost(url)) {
    e.respondWith(
      caches.open(RUNTIME).then(function (c) {
        return c.match(req).then(function (hit) {
          var net = fetch(req).then(function (res) {
            if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone());
            return res;
          }).catch(function () { return hit; });
          return hit || net;
        });
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // The update check must always see the real file, never a cached one.
  if (url.pathname.indexOf("version.json") > -1) return;

  // A cache-busted reload (index.html?v=...) deliberately wants the network.
  if (url.search) return;

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === "basic") {
          var copy = res.clone();
          caches.open(SHELL).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        // Offline and not cached: for a page request, hand back the app itself.
        if (req.mode === "navigate") {
          return caches.match("index.html").then(function (f) {
            return f || caches.match("./");
          });
        }
        return Response.error();
      });
    })
  );
});
