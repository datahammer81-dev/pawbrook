/* Relative cache so Pawbrook works on a GitHub Pages subpath. */
const CACHE = "pawbrook-v5";
const BASE = new URL("./", self.location);

const ASSETS = [
  "",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/main.js",
  "js/game.js",
  "js/data.js",
  "js/state.js",
  "js/save.js",
  "js/audio.js",
  "js/draw.js",
  "js/art.js",
  "js/ui.js",
  "assets/pets/butter.webp",
  "assets/pets/pocket.webp",
  "assets/pets/cloud.webp",
  "assets/pets/river.webp",
  "assets/pets/dusk.webp",
  "assets/pets/meadow.webp",
  "assets/pets/corgi.webp",
  "assets/pets/husky.webp",
  "assets/pets/pug.webp",
  "assets/pets/beagle.webp",
  "assets/pets/poodle.webp",
  "assets/pets/dalmatian.webp",
  "assets/pets/lantern.webp",
  "assets/pets/ink.webp",
  "assets/pets/pebble.webp",
  "assets/pets/moss.webp",
  "assets/pets/stripe.webp",
  "assets/pets/calico.webp",
  "assets/pets/siamese.webp",
  "assets/pets/rusblue.webp",
  "assets/pets/ragdoll.webp",
  "assets/pets/tortie.webp",
  "assets/scenes/bg-home.webp",
  "assets/scenes/bg-bath.webp",
  "assets/scenes/bg-park.webp",
  "assets/scenes/bg-contest.webp",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
].map((path) => new URL(path, BASE).toString());

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/sw.js")) {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => {
        if (req.mode === "navigate") return caches.match(new URL("index.html", BASE).toString());
        return new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
      });
    })
  );
});
