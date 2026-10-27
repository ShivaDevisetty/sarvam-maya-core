import webpush from "web-push";
import { prisma } from "./prisma";

export const VAPID_SUBJECT =
  process.env.VAPID_SUBJECT || "mailto:admin@sarvam-maya.local";

export const VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
  "BDIwlWaQ7Zyi1UhCs3dU7k-0t6R8FAaqDoeGbEAKHQhQIt-rKViV3GBpNHiAmtULTpvjAMBTM-Qk0jEP1UcFTBA";

export const VAPID_PRIVATE_KEY =
  process.env.VAPID_PRIVATE_KEY ||
  "ycIw3w6V5CZ1zzMpO1Ctc0IWVvyDfsncAt8xq19QS9I";

// Initialize VAPID
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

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
