import webpush from "web-push";
import { prisma } from "./prisma";

export const VAPID_SUBJECT =
  process.env.VAPID_SUBJECT || "mailto:admin@sarvam-maya.local";

export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";

// Web push stays off until both keys are set (docs/deploy.md).
export const pushConfigured = !!VAPID_PUBLIC_KEY && !!VAPID_PRIVATE_KEY;
if (pushConfigured) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

// Browsers' push services (Chrome and most others, Safari, Firefox, Edge). Any other address is refused, so a signed-in
// account can't make the server send requests to a place of its choosing when alerts go out.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
}

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  data?: {
    url?: string;
    [key: string]: unknown;
  };
  tag?: string;
}

export async function sendPushNotification(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload
): Promise<{ success: boolean; pruned?: boolean; error?: string }> {
  if (!pushConfigured) return { success: false, error: "Web push isn't configured" };
  if (!isPushEndpoint(sub.endpoint)) return { success: false, error: "Not a browser push service address" };

  const pushSubscription = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.p256dh,
      auth: sub.auth,
    },
  };

  try {
    await webpush.sendNotification(pushSubscription, JSON.stringify(payload));
    return { success: true };
  } catch (err: unknown) {
    const error = err as { statusCode?: number; message?: string };
    if (error.statusCode === 410 || error.statusCode === 404) {
      try {
        await prisma.pushSubscription.deleteMany({
          where: { endpoint: sub.endpoint },
        });
        return { success: false, pruned: true, error: "Subscription expired and pruned" };
      } catch (deleteErr) {
        return { success: false, pruned: false, error: String(deleteErr) };
      }
    }
    return { success: false, error: error.message || String(err) };
  }
}
