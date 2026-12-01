// Sarvix Core service worker (ADR 0015): the offline page and home-screen assets, plus web push.
// Pages and API data are never stored: they hold private records, and a shared phone must not keep them. API calls,
// the Vault, Budget (Sarvix) and anything that isn't a plain GET pass straight through. SHELL_ASSETS must match
// src/lib/pwa.ts (check:pwa).
// Each release registers /sw.js?v=<build>: a new cache name drops the old one, and the new worker waits until the app
// says to take over (the "New version available" prompt), so an open page never mixes two releases.
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const SHELL = `sarvix-shell-${VERSION}`;
const SHELL_ASSETS = [
  "/offline.html",
  "/offline.js",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-384.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(SHELL_ASSETS)));
});

// From the app: take over now (the person tapped "refresh"), or empty every cache (signing out).
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "CLEAR_CACHES") event.waitUntil(caches.keys().then((names) => Promise.all(names.map((name) => caches.delete(name)))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== SHELL).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Pages come from the network; with no network, the offline page.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/offline.html")));
    return;
  }

  // Only the fixed list above is served from the cache, and only when the network is down.
  if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(url.pathname)));
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { title: "Sarvix Alert", body: event.data.text() };
    }
  }

  const title = data.title || "Sarvix Alert: Upcoming Bill";
  const options = {
    body: data.body || "You have an upcoming subscription renewal.",
    icon: data.icon || "/icon-192.png",
    badge: data.badge || "/badge.png",
    data: data.data || { url: "/budget" },
    tag: data.tag || "maya-bill-alert",
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/budget";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(targetUrl) && "focus" in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
