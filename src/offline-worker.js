/* global version, assets */
const prefix = "cotizaciones-play-";
const cacheName = prefix + version;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function readCatalog(request) {
  const cache = await caches.open(cacheName);
  let response;
  try {
    response = await fetch(request);
  } catch {
    // A network failure can use the last successful public catalog.
  }
  if (response?.ok) {
    await cache.put(request, response.clone()).catch(() => {});
    return response;
  }
  const previous = await cache.match(request);
  if (!previous) return response || Response.error();
  return new Response(previous.body, {
    headers: { "Content-Type": "application/json", "X-Catalog-Offline": "1" },
  });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.pathname === "/api/games" && request.destination === "") {
    event.respondWith(readCatalog(request));
  } else if (url.origin === self.location.origin) {
    if (request.mode === "navigate" && (url.pathname === "/" || url.pathname === "/favoritos" || url.pathname === "/catalogo" || url.pathname.startsWith("/tienda") || url.pathname.startsWith("/juego/"))) {
      event.respondWith(fetch(request).catch(async () => {
        const cache = await caches.open(cacheName);
        const shell = await cache.match("/");
        return shell ? new Response(shell.body, {headers:{"Content-Type":"text/html; charset=utf-8"}}) : Response.error();
      }));
    } else if (assets.includes(url.pathname)) {
      event.respondWith(caches.match(request).then(hit => hit || fetch(request)));
    }
  }
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const id = event.notification.data?.id;
  if (Number.isSafeInteger(id)) event.waitUntil(self.clients.openWindow("/juego/" + id));
});
