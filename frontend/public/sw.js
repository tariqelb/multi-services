// public/sw.js — MultiServices service worker (installable app).
//
// - Pages: always from the network (a new version shows at once); without
//   network, the offline page (everything in the app needs the internet).
// - Built files (/assets/*, their names change at each version): from the
//   cache first, so the app opens fast.
// - Icons and images of the site: from the cache, refreshed in the background.
// - The API, uploads, share links and other websites are never cached here.
//
// Change VERSION to clear the old caches of every phone.

const VERSION = "v1";
const ASSETS = `ms-assets-${VERSION}`;
const STATIC = `ms-static-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const MAX_ASSETS = 150;

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(STATIC)
            .then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png", "/manifest.webmanifest"]))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((names) => Promise.all(names.filter((name) => name.startsWith("ms-") && ![ASSETS, STATIC].includes(name)).map((name) => caches.delete(name))))
            .then(() => self.clients.claim()),
    );
});

async function trim(cacheName, max) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    for (const request of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(request);
}

async function networkFirstPage(request) {
    try {
        return await fetch(request);
    } catch {
        return caches.match(OFFLINE_URL);
    }
}

async function cacheFirst(request) {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
        const cache = await caches.open(ASSETS);
        await cache.put(request, response.clone());
        trim(ASSETS, MAX_ASSETS);
    }
    return response;
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(STATIC);
    const cached = await cache.match(request);
    const network = fetch(request)
        .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
        })
        .catch(() => cached);
    return cached || network;
}

self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return; // API host, images of other sites...
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/") || url.pathname.startsWith("/s/") || url.pathname === "/sw.js") return;

    if (request.mode === "navigate") {
        event.respondWith(networkFirstPage(request));
    } else if (url.pathname.startsWith("/assets/")) {
        event.respondWith(cacheFirst(request));
    } else if (/\.(png|jpe?g|webp|svg|ico|woff2?|webmanifest)$/i.test(url.pathname)) {
        event.respondWith(staleWhileRevalidate(request));
    }
});

// Step 6/7 (push notifications) will add "push" and "notificationclick" here.
