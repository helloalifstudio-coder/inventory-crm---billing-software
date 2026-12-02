// AGM Showroom Suite v9.0 — Network-First Service Worker
// Always fetches fresh HTML/JS/CSS on deploy; falls back to cache only when offline.
const CACHE_NAME = "agm-showroom-v9-1";
const SHELL_ASSETS = [
    "/",
    "/index.html",
    "/app.js",
    "/web_api_bridge.js",
    "/finance_vault_ui.js",
    "/mobile.css",
    "/manifest.json",
    "/favicon.ico",
    "/assets/alif-growth-media-logo.png",
    "/vendor/chart.umd.min.js",
    "/vendor/JsBarcode.all.min.js"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {}))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;
    const url = new URL(req.url);

    // Never cache API calls
    if (url.pathname.startsWith("/api/")) {
        event.respondWith(fetch(req));
        return;
    }

    // Network-First for HTML, JS, CSS, JSON (instant deploys on mobile & desktop)
    const isCodeOrDoc =
        req.mode === "navigate" ||
        url.pathname === "/" ||
        /\.(html|js|css|json)$/i.test(url.pathname);

    if (isCodeOrDoc) {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.status === 200 && url.origin === self.location.origin) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(() => caches.match(req).then((c) => c || caches.match("/index.html")))
        );
        return;
    }

    // Stale-while-revalidate for static images/fonts
    event.respondWith(
        caches.match(req).then((cached) => {
            const net = fetch(req)
                .then((res) => {
                    if (res && res.status === 200 && url.origin === self.location.origin) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(() => cached);
            return cached || net;
        })
    );
});
