// Hand-rolled service worker — next-pwa (last published 2022, Webpack-only)
// can't run under Next.js 16's Turbopack build, so this does the same job
// by hand: precache the offline fallback + static PWA assets, then a plain
// network-first runtime cache for everything else so the app still opens
// (to whatever was last successfully loaded) without a connection.
const CACHE_VERSION = "modusys-v3";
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

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Uploaded files (photos, PDFs, voice notes, videos) are served by the app itself at
  // /api/files/*. Never put them in this offline cache: it would grow without limit (100 MB
  // videos), keep private files on the device after sign-out, and keep serving deleted ones.
  // The browser's normal private HTTP cache already handles repeat views.
  if (url.pathname.startsWith("/api/files/")) return;

  // Navigations (loading a page): see navigate() below.
  if (request.mode === "navigate") {
    // PDF exports and other /api/ downloads can be slow on purpose: leave them to the browser.
    if (url.pathname.startsWith("/api/")) return;
    event.respondWith(navigate(request));
    return;
  }

  // Everything else (assets, API GETs) — network first, falling back to
  // whatever was cached from a previous successful load.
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

// Navigations: network first. No network → the last cached copy of that page,
// else /offline. Server down (502/503/504 or Cloudflare 52x/530, e.g. Cloudflare 502/530 while the app
// restarts) or no answer within 15 s → /offline, which says "isn't responding"
// and has the waiting game, instead of a bare browser or Cloudflare error.
const NAV_TIMEOUT_MS = 15000;
// Gateway / proxy "server unreachable" answers only: a plain 500 is the app's own error page.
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
    // Only a real network failure falls back to the stale page; a down or slow server goes to /offline.
    if (err instanceof TypeError) return caches.match(request).then((cached) => cached || offline());
    return offline();
  });
}
