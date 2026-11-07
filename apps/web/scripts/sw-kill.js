// Service-worker kill switch (docs/deploy.md, "Home-screen app", kill switch; ADR 0015). Not served while it sits here.
// To ship it, copy it over public/sw.js and set SW_ENABLED = false in src/lib/pwa.ts (check:pwa insists on both).
// Every browser and installed app that has the worker fetches /sw.js on its own (it's served no-store), even if the
// app's pages are broken. This version takes over at once, deletes every cache this site made, and unregisters itself.
// It doesn't reload any page: the next page load runs without a service worker.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.map((name) => caches.delete(name))))
      .then(() => self.registration.unregister())
  );
});
