/* الباقيات الصالحات — offline shell with instant updates.
   CACHE is bumped on every build, and the page registers this file as sw.js?v=<build>, so a copy of
   sw.js held at a CDN edge can never keep an old build in front of the user.
   index.html is network-first: a fresh copy on every open, the cached one only when offline. */
var CACHE = "tasbih-2026-12-25-1320";
var ASSETS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];

self.addEventListener("install", function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      /* no-store while installing: never take a stale page out of the HTTP cache */
      return Promise.all(ASSETS.map(function(u){
        return fetch(new Request(u, { cache: "no-store" })).then(function(res){
          if(res && (res.ok || res.type === "opaque")) return c.put(u, res);
        }).catch(function(){});
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

/* the page can ask the waiting worker to take over immediately */
self.addEventListener("message", function(e){
  if(e.data === "skipWaiting"){ try{ self.skipWaiting(); }catch(err){} }
});

self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET") return;
  var url = new URL(req.url);
  if(url.origin !== location.origin) return;   /* audio streams and the times API go straight to the network */

  /* the page itself: always from the network, cache only as the offline fallback */
  if(req.mode === "navigate"){
    e.respondWith(
      fetch(new Request(req.url, { cache: "no-store", credentials: "same-origin" })).then(function(res){
        if(res && res.ok){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put("./index.html", copy); });
        }
        return res;
      }).catch(function(){
        return caches.match("./index.html").then(function(hit){ return hit || caches.match("./"); });
      })
    );
    return;
  }

  /* icons, manifest, anything else local: cache first for speed, refreshed from the network when missing */
  e.respondWith(
    caches.match(req).then(function(hit){
      if(hit) return hit;
      return fetch(new Request(req, { cache: "no-store" })).then(function(res){
        if(res && res.ok){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
