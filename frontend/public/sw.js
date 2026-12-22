// Caches the app itself so it opens without a connection. Workout data lives in IndexedDB.
const CACHE = "gym-os-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const page = await fetch("/", { cache: "reload" });
      if (!page.ok) throw new Error(`Server answered ${page.status}`);
      const html = await page.text();
      const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await cache.put("/", new Response(html, { headers: { "Content-Type": "text/html" } }));
      await cache.addAll([...assets, "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png"]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/images/")) return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          // A login proxy's redirect must reach the browser so that it can show the login page.
          if (response.type === "opaqueredirect") return response;
          // The server is restarting or broken: open the saved app instead of an error page.
          if (!response.ok) return (await caches.match("/")) || response;
          if (response.headers.get("Content-Type")?.startsWith("text/html")) {
            const copy = response.clone();
            caches.open(CACHE).then((c) => c.put("/", copy));
          }
          return response;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }
  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          const copy = response.clone();
          if (response.ok) caches.open(CACHE).then((c) => c.put(request, copy));
          return response;
        }),
    ),
  );
});
