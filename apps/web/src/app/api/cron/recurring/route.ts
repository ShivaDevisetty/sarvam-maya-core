import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { sendPushNotification } from "@/lib/pushServer";

export const runtime = "nodejs";
export const maxDuration = 300;

// GET /api/cron/recurring - Vercel Cron triggered daily
// Scans for active subscriptions renewing in the next 3 days and sends Web Push notifications
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const in3Days = new Date(Date.now() + 3 * 86_400_000);

  // Find active subscriptions whose next billing/renewal date falls within [now, now + 3 days]
  const upcomingSubscriptions = await prisma.subscription.findMany({
    where: {
      active: true,
      OR: [
        { nextBillingDate: { gte: now, lte: in3Days } },
        { nextRenewal: { gte: now, lte: in3Days } },
      ],
    },
    include: {
      user: {
        include: {
          pushSubscriptions: true,
        },
      },
    },
  });

  let notificationsSent = 0;
  let prunedCount = 0;

  for (const sub of upcomingSubscriptions) {
    const dueDate = sub.nextBillingDate ?? sub.nextRenewal ?? now;
    const diffMs = dueDate.getTime() - now.getTime();
    const days = Math.max(0, Math.ceil(diffMs / 86_400_000));
    const dayText = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;

    const formattedAmount = Number(sub.amount).toFixed(2);
    const title = `Sarvix Alert: ${sub.name}`;
    const body = `Sarvix Alert: ${sub.name} (${sub.currency} ${formattedAmount}) is due ${dayText}.`;

    const userPushSubs = sub.user?.pushSubscriptions ?? [];
    for (const pushSub of userPushSubs) {
      const result = await sendPushNotification(
        { endpoint: pushSub.endpoint, p256dh: pushSub.p256dh, auth: pushSub.auth },
        {
          title,
          body,
          tag: `recurring-${sub.id}-${dueDate.toISOString().slice(0, 10)}`,
          data: { url: "/expenses" },
        }
      );

      if (result.success) {
        notificationsSent++;
      } else if (result.pruned) {
        prunedCount++;
      }
    }
  }

  await audit(null, "system", "cron.recurring", null, { checked: upcomingSubscriptions.length, sent: notificationsSent, pruned: prunedCount });
  return NextResponse.json({
    checkedSubscriptions: upcomingSubscriptions.length,
    notificationsSent,
    prunedSubscriptions: prunedCount,
    timestamp: new Date().toISOString(),
  });
}
