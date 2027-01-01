const CACHE_NAME = "boutika-shell-v5";
const PAGE_CACHE = "boutika-pages-v5";
const OFFLINE_URL = "/hors-connexion";
const NEVER_CACHE = ["/connexion", "/licence", "/entreprise", "/administrateur", "/createur"];
const SHELL_ASSETS = [
  OFFLINE_URL,
  "/assets/branding/bck_mobile.png",
  "/assets/branding/bck_desk.png",
  "/assets/branding/dtech-logo.png",
  "/assets/branding/boutika_logo_vertical.png",
  "/assets/branding/Boutika_logo_horizontal.png",
  "/assets/3d/boutika-shopping-cart-3d(1).png",
  ...Array.from({ length: 10 }, (_, i) => "/assets/products/qnc-" + String(i + 1).padStart(3, "0") + ".svg")
];

self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(SHELL_ASSETS.map(async asset => {
    try {
      const response = await fetch(asset, { cache: "reload" });
      if (response.ok) await cache.put(asset, response);
    } catch {}
  }));
  await self.skipWaiting();
})()));

self.addEventListener("activate", event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith("boutika-") && ![CACHE_NAME, PAGE_CACHE].includes(key)).map(key => caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener("message", event => {
  if (event.data?.type === "BOUTIKA_CLEAR_PRIVATE_PAGES") {
    event.waitUntil(caches.delete(PAGE_CACHE));
  }
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    const protectedSetup = NEVER_CACHE.some(path => url.pathname === path || url.pathname.startsWith(path + "/"));
    if (protectedSetup) {
      event.respondWith(fetch(request).catch(async () =>
        (await caches.match(OFFLINE_URL)) || new Response("BOUTIKä est hors connexion.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
        })
      ));
      return;
    }
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          const cache = await caches.open(PAGE_CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return (await caches.match(request)) ||
          (await caches.match(OFFLINE_URL)) ||
          new Response("BOUTIKä est hors connexion. Ouvrez une page déjà visitée ou reconnectez-vous.", {
            status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
      }
    })());
    return;
  }

  const protectedRoute = NEVER_CACHE.some(path => url.pathname === path || url.pathname.startsWith(path + "/"));
  const isRscRequest = request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (isRscRequest && !protectedRoute) {
    event.respondWith((async () => {
      const cache = await caches.open(PAGE_CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch {
        return (await cache.match(request)) || new Response("Cette page n’a pas encore été mise en cache pour le mode hors connexion.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })());
    return;
  }

  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })());
  }
});
