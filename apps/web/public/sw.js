// Sarvam Maya Core - Web Push Service Worker
self.addEventListener("push", (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { title: "Maya Alert", body: event.data.text() };
    }
  }

  const title = data.title || "Maya Alert: Upcoming Bill";
  const options = {
    body: data.body || "You have an upcoming subscription renewal.",
    icon: data.icon || "/icon-192.png",
    badge: data.badge || "/badge.png",
    data: data.data || { url: "/expenses" },
    tag: data.tag || "maya-bill-alert",
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/expenses";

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
