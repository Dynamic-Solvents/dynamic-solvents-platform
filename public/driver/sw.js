/* Cache only the public driver shell. Never cache API responses or evidence. */
const DRIVER_CACHE = "ds-driver-shell-v7";
const DRIVER_FILES = ["/dynamic-solvents-logo.webp", "/driver/", "/driver/style.css", "/driver/app.mjs", "/driver/outbox.mjs", "/driver/logout.mjs","/driver/report-intent.mjs", "/driver/store.mjs", "/driver/icon.svg", "/driver/manifest.webmanifest", "/driver/fonts/inter-tight-latin-400-normal.woff2", "/driver/fonts/inter-tight-latin-500-normal.woff2", "/driver/fonts/inter-tight-latin-600-normal.woff2", "/driver/fonts/inter-tight-latin-700-normal.woff2"];
self.addEventListener("install", (event) => { event.waitUntil(caches.open(DRIVER_CACHE).then((cache) => cache.addAll(DRIVER_FILES))); });
self.addEventListener("activate", (event) => { event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("ds-driver-shell-") && key !== DRIVER_CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Cloudflare canonicalizes index.html to the directory URL. Cache the final
  // navigation URL so offline reload works in the deployed Worker too.
  if(url.pathname === "/driver/index.html")url.pathname="/driver/";
  if(event.request.method !== "GET" || url.origin !== self.location.origin || !DRIVER_FILES.includes(url.pathname)) return;
  event.respondWith(fetch(event.request).then((response) => { if(response.ok) { const copy=response.clone(); event.waitUntil(caches.open(DRIVER_CACHE).then((cache) => cache.put(url.pathname,copy))); } return response; }).catch(() => caches.match(url.pathname)));
});
