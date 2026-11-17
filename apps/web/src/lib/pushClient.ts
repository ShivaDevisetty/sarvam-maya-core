// Client-side Web Push notification helpers
import { canOfferPush, swUrl } from "./pwa";

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData =
    typeof window !== "undefined" && typeof window.atob === "function"
      ? window.atob(base64)
      : Buffer.from(base64, "base64").toString("binary");
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// False while the site's service workers are switched off (SW_ENABLED), so no permission prompt and no alerts banner,
// and outside production builds, where ServiceWorkerRegister installs no worker either.
export function isPushSupported(): boolean {
  return typeof window !== "undefined" && process.env.NODE_ENV === "production" && canOfferPush(window, navigator);
}

export function getPushPermission(): NotificationPermission | "unsupported" {
  if (!isPushSupported()) return "unsupported";
  return Notification.permission;
}

// The same versioned worker ServiceWorkerRegister installs: registering a different URL here would replace it and break
// the "New version available" prompt.
// Callers check isPushSupported() first.
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration> {
  return await navigator.serviceWorker.register(swUrl(), { scope: "/" });
}

// Android Chrome and the iPhone app show notifications only through the service worker: `new Notification` throws
// there ("Illegal constructor"). A laptop without a worker uses the page's own. Never throws; the in-app list still has it.
export async function showLocalNotification(title: string, options: NotificationOptions): Promise<void> {
  try {
    const registration = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : undefined;
    // A tap opens notification.data.url (sw.js), so it comes back to this page rather than the worker's default.
    if (registration) await registration.showNotification(title, { data: { url: location.pathname }, ...options });
    else new Notification(title, options);
  } catch {
    // Not allowed here: nothing more to do.
  }
}

export async function subscribeToPush(
  explicitKey?: string,
  sendTest = false
): Promise<{ success: boolean; error?: string }> {
  if (!isPushSupported()) {
    return { success: false, error: "Push notifications are not supported by this browser." };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { success: false, error: "Notification permission was denied." };
  }

  try {
    await registerServiceWorker();
    const registration = await navigator.serviceWorker.ready;

    let vapidKey =
      explicitKey || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

    if (!vapidKey) {
      const res = await fetch("/api/notifications/subscribe");
      if (res.ok) {
        const data = await res.json();
        vapidKey = data.vapidPublicKey;
      }
    }

    if (!vapidKey) throw new Error("Web push isn't configured on this site");

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      const convertedVapidKey = urlBase64ToUint8Array(vapidKey);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedVapidKey as unknown as BufferSource,
      });
    }

    const payload = subscription.toJSON();
    const res = await fetch("/api/notifications/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: payload,
        test: sendTest,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { success: false, error: data.error || "Failed to register subscription on server." };
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to subscribe." };
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.serviceWorker) return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return true;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();
      await fetch("/api/notifications/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
    }
    return true;
  } catch {
    return false;
  }
}
