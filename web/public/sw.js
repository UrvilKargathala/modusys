const CACHE_VERSION = "modusys-v4";
const PRECACHE_URLS = [
  "/offline",
  "/offline-game.js",
  "/manifest.json",
  "/icons/icon-192.png?v=2",
  "/icons/icon-512.png?v=2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data !== "clear-private") return;
  const keep = new Set(PRECACHE_URLS.map((path) => new URL(path, self.location.origin).href));
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.keys().then((requests) => Promise.all(requests.filter((r) => !keep.has(r.url)).map((r) => cache.delete(r))))
    )
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(request));
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

const NAV_TIMEOUT_MS = 15000;
const DOWN_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 530]);

function navigate(request) {
  const network = fetch(request).then((response) => {
    if (DOWN_STATUSES.has(response.status)) throw new Error("server " + response.status);
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
    }
    return response;
  });
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), NAV_TIMEOUT_MS));
  return Promise.race([network, timeout]).catch((err) => {
    const offline = () => caches.match("/offline").then((page) => page || Response.error());
    if (err instanceof TypeError) return caches.match(request).then((cached) => cached || offline());
    return offline();
  });
}
