// Hand-rolled service worker — next-pwa (last published 2022, Webpack-only)
// can't run under Next.js 16's Turbopack build, so this does the same job
// by hand: precache the offline fallback + static PWA assets, then a plain
// network-first runtime cache for everything else so the app still opens
// (to whatever was last successfully loaded) without a connection.
const CACHE_VERSION = "modusys-v2";
const PRECACHE_URLS = [
  "/offline",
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

  // Navigations (loading a page) — network first, cached page as fallback,
  // /offline as the last resort so the app never shows a bare browser error.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match("/offline")))
    );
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
