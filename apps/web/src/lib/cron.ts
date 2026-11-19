import { timingSafeEqual } from "node:crypto";
import { audit } from "@/lib/audit";
import { billAlertText } from "@/lib/display";
import { ERROR_LOG_DAYS } from "@/lib/errorLog";
import { prisma } from "@/lib/prisma";
import { sendPushNotification } from "@/lib/pushServer";
import { getSettings } from "@/lib/storage/settings";
import { dayOf, reminderDay, reminderDue } from "@/lib/txReminder";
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

// Web Push notices for active subscriptions renewing in the next 3 days, unless the owner turned off Bills
// (Settings › Notifications: Upcoming Transactions, or Bills under Module notifications; no row means on).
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
    include: { user: { include: { pushSubscriptions: true, notificationPrefs: { where: { module: "BILLS" }, select: { enabled: true } } } } },
  });

  let notificationsSent = 0;
  let prunedCount = 0;

  for (const sub of upcomingSubscriptions) {
    if (sub.user?.notificationPrefs[0]?.enabled === false) continue;
    const dueDate = sub.nextBillingDate ?? sub.nextRenewal ?? now;
    // Lock screens show these: the bill and due date only, the amount stays in the app.
    const { title, body } = billAlertText(sub.name, dueDate, now, sub.user?.dateFormat ?? "DD/MM/YYYY");

    for (const pushSub of sub.user?.pushSubscriptions ?? []) {
      const result = await sendPushNotification(
        { endpoint: pushSub.endpoint, p256dh: pushSub.p256dh, auth: pushSub.auth },
        { title, body, tag: `recurring-${sub.id}-${dueDate.toISOString().slice(0, 10)}`, data: { url: "/budget" } },
      );
      if (result.success) notificationsSent++;
      else if (result.pruned) prunedCount++;
    }
  }

  await audit(null, "system", "cron.recurring", null, { checked: upcomingSubscriptions.length, sent: notificationsSent, pruned: prunedCount });
  return { checkedSubscriptions: upcomingSubscriptions.length, notificationsSent, prunedSubscriptions: prunedCount };
}

// Cashflow's transaction reminder (lib/txReminder.ts), run every hour of the evening by /api/cron/reminders. An
// account's day is claimed before sending, so two runs at once, or a retried one, send it once; if every send failed
// for a reason other than a dead subscription, the claim is given back and the next hour tries again. Raw SQL so the
// claim doesn't move the account's updatedAt; days go in as YYYY-MM-DD text, so the session timezone can't shift them.
export async function runReminders(now = new Date()) {
  const users = await prisma.user.findMany({
    where: { isActive: true, txReminder: true, pushSubscriptions: { some: {} } },
    select: { id: true, txReminderMode: true, txReminderHour: true, txReminderSentOn: true, lastOpenedOn: true, pushSubscriptions: true },
  });

  const today = reminderDay(now);
  let sent = 0;
  let pruned = 0;
  for (const u of users) {
    if (!reminderDue({ mode: u.txReminderMode, hour: u.txReminderHour, lastOpenedOn: u.lastOpenedOn, sentOn: u.txReminderSentOn }, now)) continue;
    const claimed = await prisma.$executeRaw`UPDATE "users" SET "txReminderSentOn" = ${today}::date WHERE "id" = ${u.id} AND ("txReminderSentOn" IS NULL OR "txReminderSentOn" <> ${today}::date)`;
    if (!claimed) continue;
    let delivered = 0;
    let failed = 0;
    for (const p of u.pushSubscriptions) {
      const result = await sendPushNotification(
        { endpoint: p.endpoint, p256dh: p.p256dh, auth: p.auth },
        { title: "Add today's transactions", body: "Keep Cashflow up to date: add what you spent and received today.", tag: `tx-reminder-${today}`, data: { url: "/budget" } },
      );
      if (result.success) delivered++;
      else if (result.pruned) pruned++;
      else failed++;
    }
    sent += delivered;
    if (!delivered && failed) await prisma.$executeRaw`UPDATE "users" SET "txReminderSentOn" = ${dayOf(u.txReminderSentOn)}::date WHERE "id" = ${u.id}`;
  }

  await audit(null, "system", "cron.reminders", null, { checked: users.length, sent, pruned });
  return { checkedAccounts: users.length, notificationsSent: sent, prunedSubscriptions: pruned };
}

// Empties files trashed more than trashDays ago (each from its owner's own Drive), drops failed sign-ins older
// than a day (the rate limit needs 15 minutes) and error-log groups not seen for 30 days.
export async function runDaily() {
  const days = (await getSettings()).trashDays;
  const emptied = await emptyTrash({ olderThan: new Date(Date.now() - days * 86_400_000) });
  if (emptied) await audit(null, "data-storage", "trash.auto-empty", null, { count: emptied, days });
  const { count: attempts } = await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } } });
  // The error log keeps an error group until it hasn't been seen for ERROR_LOG_DAYS (lib/errorLog.ts).
  const { count: errors } = await prisma.errorLog.deleteMany({ where: { lastSeen: { lt: new Date(Date.now() - ERROR_LOG_DAYS * 86_400_000) } } });
  await audit(null, "system", "cron.daily", null, { emptied, attempts, errors });
  return { emptied, attempts };
}
