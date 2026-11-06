import { timingSafeEqual } from "node:crypto";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { sendPushNotification } from "@/lib/pushServer";
import { getSettings } from "@/lib/storage/settings";
import { emptyTrash } from "@/lib/storage/trash";

// The once-a-day jobs, run in order by /api/cron/daily-runner (the one cron in vercel.json). Each leaves an audit row
// ("cron.recurring", "cron.daily") even with nothing to do, so /api/cron/health and Settings › System Telemetry can
// tell a job that stopped from one that was idle.

// "Authorization: Bearer <CRON_SECRET>", compared in constant time. Without CRON_SECRET set, nobody gets in.
export function cronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return !!secret && given.length === wanted.length && timingSafeEqual(given, wanted);
}

// Web Push notices for active subscriptions renewing in the next 3 days.
export async function runRecurring() {
  const now = new Date();
  const in3Days = new Date(Date.now() + 3 * 86_400_000);

  const upcomingSubscriptions = await prisma.subscription.findMany({
    where: {
      active: true,
      OR: [
        { nextBillingDate: { gte: now, lte: in3Days } },
        { nextRenewal: { gte: now, lte: in3Days } },
      ],
    },
    include: { user: { include: { pushSubscriptions: true } } },
  });

  let notificationsSent = 0;
  let prunedCount = 0;

  for (const sub of upcomingSubscriptions) {
    const dueDate = sub.nextBillingDate ?? sub.nextRenewal ?? now;
    const days = Math.max(0, Math.ceil((dueDate.getTime() - now.getTime()) / 86_400_000));
    const dayText = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
    const title = `Sarvix Alert: ${sub.name}`;
    const body = `Sarvix Alert: ${sub.name} (${sub.currency} ${Number(sub.amount).toFixed(2)}) is due ${dayText}.`;

    for (const pushSub of sub.user?.pushSubscriptions ?? []) {
      const result = await sendPushNotification(
        { endpoint: pushSub.endpoint, p256dh: pushSub.p256dh, auth: pushSub.auth },
        { title, body, tag: `recurring-${sub.id}-${dueDate.toISOString().slice(0, 10)}`, data: { url: "/expenses" } },
      );
      if (result.success) notificationsSent++;
      else if (result.pruned) prunedCount++;
    }
  }

  await audit(null, "system", "cron.recurring", null, { checked: upcomingSubscriptions.length, sent: notificationsSent, pruned: prunedCount });
  return { checkedSubscriptions: upcomingSubscriptions.length, notificationsSent, prunedSubscriptions: prunedCount };
}

// Empties files trashed more than trashDays ago (each from its owner's own Drive) and drops failed sign-ins older
// than a day (the rate limit needs 15 minutes).
export async function runDaily() {
  const days = (await getSettings()).trashDays;
  const emptied = await emptyTrash({ olderThan: new Date(Date.now() - days * 86_400_000) });
  if (emptied) await audit(null, "data-storage", "trash.auto-empty", null, { count: emptied, days });
  const { count: attempts } = await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } } });
  await audit(null, "system", "cron.daily", null, { emptied, attempts });
  return { emptied, attempts };
}
