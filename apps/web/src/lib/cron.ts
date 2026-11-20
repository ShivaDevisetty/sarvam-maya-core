import { timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { audit } from "@/lib/audit";
import { billAlertText } from "@/lib/display";
import { ERROR_LOG_DAYS } from "@/lib/errorLog";
import { prisma } from "@/lib/prisma";
import { sendPushNotification } from "@/lib/pushServer";
import { getSettings } from "@/lib/storage/settings";
import { dayOf, idExpiryText, idExpiryWindow, reminderDay, reminderDue, taskReminderWindow } from "@/lib/txReminder";
import { billDue, dayKey, expenseDay, isPaidDate, nextDate, subscriptionDate, subscriptionDue, type AutoPayPrefs } from "@/lib/autoPay";
import { iconColorFor } from "@/lib/expensesServer";
import { checkBudgetRecordQuota, checkExpenseQuota } from "@/lib/quotas";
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

  // To-Do's reminders share the run; their failure is recorded in the same audit row instead of failing it.
  const tasks = await runTaskReminders(now).catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }));
  await audit(null, "system", "cron.reminders", null, { checked: users.length, sent, pruned, tasks });
  return { checkedAccounts: users.length, notificationsSent: sent, prunedSubscriptions: pruned, tasks };
}

type PushTarget = { endpoint: string; p256dh: string; auth: string };
// Sends one alert to each of an account's devices: how many arrived, were dead (and pruned), or failed otherwise.
async function pushToAll(subs: PushTarget[], payload: Parameters<typeof sendPushNotification>[1]) {
  let delivered = 0, pruned = 0, failed = 0;
  for (const p of subs) {
    const result = await sendPushNotification({ endpoint: p.endpoint, p256dh: p.p256dh, auth: p.auth }, payload);
    if (result.success) delivered++;
    else if (result.pruned) pruned++;
    else failed++;
  }
  return { delivered, pruned, failed };
}

// To-Do reminders (Settings › Notifications), on the evening runs: each open task whose reminder time passed in the
// last two hours, for admins who switched them on (To-Do is theirs; lib/admins.ts). Claimed before sending, once per
// reminder time (/api/tasks clears reminderPushedAt when the time changes); handed back when every send failed for a reason other than a dead device.
async function runTaskReminders(now: Date) {
  const { from, to } = taskReminderWindow(now);
  const users = await prisma.user.findMany({
    where: { isActive: true, role: "ADMIN", notifyTaskReminders: true, pushSubscriptions: { some: {} } },
    select: { id: true, dataOwnerId: true, pushSubscriptions: true },
  });
  let sent = 0;
  for (const u of users) {
    const due = await prisma.task.findMany({
      where: { userId: u.dataOwnerId ?? u.id, completed: false, reminderAt: { gt: from, lte: to } },
      select: { id: true, title: true, reminderPushedAt: true },
      take: 20,
    });
    for (const t of due) {
      const claimed = await prisma.$executeRaw`UPDATE "tasks" SET "reminderPushedAt" = ${now} WHERE "id" = ${t.id} AND "reminderPushedAt" IS NULL`;
      if (!claimed) continue;
      const title = t.title.length > 80 ? `${t.title.slice(0, 79)}…` : t.title;
      const result = await pushToAll(u.pushSubscriptions, { title, body: "To-Do reminder", tag: `task-${t.id}`, data: { url: "/tasks" } });
      sent += result.delivered;
      if (!result.delivered && result.failed) await prisma.$executeRaw`UPDATE "tasks" SET "reminderPushedAt" = ${t.reminderPushedAt} WHERE "id" = ${t.id}`;
    }
  }
  return { accounts: users.length, sent };
}

// My IDs expiring (Settings › Notifications), in the daily job: one alert per document a week before its expiry date
// (or on a later day of that week if a run was missed), for admins who switched it on. Claimed per expiry date before
// sending, so a renewed document (a new date) is alerted again; raw SQL so the claim doesn't move updatedAt.
export async function runIdExpiryAlerts(now = new Date()) {
  const { from, to } = idExpiryWindow(now);
  const users = await prisma.user.findMany({
    where: { isActive: true, role: "ADMIN", notifyIdExpiry: true, pushSubscriptions: { some: {} } },
    select: { id: true, dataOwnerId: true, pushSubscriptions: true },
  });
  let documents = 0, sent = 0;
  for (const u of users) {
    const expiring = await prisma.identityRecord.findMany({
      where: { userId: u.dataOwnerId ?? u.id, expiryKind: "date", expiryDate: { gte: from, lt: to } },
      select: { id: true, identityType: true, expiryDate: true, expiryAlertedFor: true },
    });
    for (const d of expiring) {
      if (!d.expiryDate) continue;
      const claimed = await prisma.$executeRaw`UPDATE "identity_records" SET "expiryAlertedFor" = "expiryDate"::date WHERE "id" = ${d.id} AND "expiryDate" IS NOT NULL AND ("expiryAlertedFor" IS NULL OR "expiryAlertedFor" <> "expiryDate"::date)`;
      if (!claimed) continue;
      documents++;
      const result = await pushToAll(u.pushSubscriptions, { ...idExpiryText(d.identityType, d.expiryDate, now), tag: `id-expiry-${d.id}-${dayOf(d.expiryDate)}`, data: { url: "/identity" } });
      sent += result.delivered;
      if (!result.delivered && result.failed) await prisma.$executeRaw`UPDATE "identity_records" SET "expiryAlertedFor" = ${dayOf(d.expiryAlertedFor)}::date WHERE "id" = ${d.id}`;
    }
  }
  await audit(null, "system", "cron.idexpiry", null, { accounts: users.length, documents, sent });
  return { checkedAccounts: users.length, documents, notificationsSent: sent };
}

// The category Auto Pay files an expense under: the account's own (the first of `names` it has), or one it adds.
async function autoPayCategory(userId: string, names: string[]): Promise<string> {
  for (const name of names) {
    const found = await prisma.expenseCategory.findFirst({ where: { userId, isIncome: false, name: { equals: name, mode: "insensitive" } }, select: { id: true } });
    if (found) return found.id;
  }
  const name = names[0];
  return (await prisma.expenseCategory.create({ data: { userId, name, group: "Other", isIncome: false, ...iconColorFor(name) }, select: { id: true } })).id;
}

// Auto Pay (Settings › More; lib/autoPay.ts): for each account with it on, settles what's due in Cashflow. A scheduled
// bill is claimed (paid: false → true), its expense recorded from "Pay from" and, if it repeats, next month's bill added,
// all in one transaction; a subscription is claimed by moving its date on, the same way. So a rerun, or two runs at
// once, settles each item once. Only items due since Auto Pay was switched on are settled. Items in a currency other
// than the account's, sample data, and anything past the account's quotas (checked before each item) are left for the owner.
export async function runAutoPay(now = new Date()) {
  const today = dayKey(now);
  const endOfToday = new Date(`${today}T23:59:59.999Z`);
  const users = await prisma.user.findMany({
    where: { isActive: true, autoPay: true, autoPayAccountId: { not: null } },
    select: { id: true, dataOwnerId: true, autoPayRepeating: true, autoPaySubscriptions: true, autoPayOneOff: true, autoPayDate: true, autoPayAccountId: true, autoPaySince: true },
  });

  let bills = 0, subscriptions = 0, skipped = 0;
  for (const u of users) {
    const owner = u.dataOwnerId ?? u.id;
    const prefs: AutoPayPrefs = { on: true, repeating: u.autoPayRepeating, subscriptions: u.autoPaySubscriptions, oneOff: u.autoPayOneOff, paidDate: isPaidDate(u.autoPayDate) ? u.autoPayDate : "due", accountId: u.autoPayAccountId, since: u.autoPaySince ? dayKey(u.autoPaySince) : today };
    const account = await prisma.expenseAccount.findFirst({ where: { id: prefs.accountId!, userId: owner, archived: false }, select: { id: true, currency: true } });
    if (!account) { skipped++; continue; }
    const roomFor = async (newBill: boolean) => (await checkExpenseQuota(owner)).allowed && (!newBill || (await checkBudgetRecordQuota(owner)).allowed);
    const expense = (description: string, amount: Prisma.Decimal, day: string, categoryId: string) => ({
      userId: owner, type: "EXPENSE" as const, description, categoryId, currency: account.currency, amount,
      date: new Date(`${day}T00:00:00.000Z`), accountId: account.id, notes: "Paid by Auto Pay",
    });

    const dueBills = await prisma.bill.findMany({ where: { userId: owner, paid: false, isSample: false, dueDate: { lte: endOfToday }, currency: account.currency } });
    let billsCategory: string | null = null;
    for (const b of dueBills) {
      if (!billDue(b, today, prefs)) continue;
      if (!(await roomFor(b.recurring))) { skipped++; break; }
      billsCategory ??= await autoPayCategory(owner, ["Bills", "Bills & Utilities", "Bills & Fees", "Utilities"]);
      const done = await prisma.$transaction(async (tx) => {
        const claimed = await tx.bill.updateMany({ where: { id: b.id, paid: false }, data: { paid: true } });
        if (!claimed.count) return false;
        await tx.expenseTransaction.create({ data: expense(b.name, b.amount, expenseDay(b.dueDate, today, prefs.paidDate), billsCategory!) });
        if (b.recurring) await tx.bill.create({ data: { userId: owner, name: b.name, amount: b.amount, currency: b.currency, dueDate: nextDate(b.dueDate), recurring: true, paid: false, shared: b.shared } });
        return true;
      });
      if (done) bills++;
    }

    if (prefs.subscriptions) {
      const dueSubs = await prisma.subscription.findMany({
        where: { userId: owner, active: true, autoRenew: true, isSample: false, currency: account.currency, OR: [{ nextRenewal: { lte: endOfToday } }, { nextRenewal: null, nextBillingDate: { lte: endOfToday } }] },
      });
      let subsCategory: string | null = null;
      for (const s of dueSubs) {
        if (!subscriptionDue(s, today, prefs)) continue;
        if (!(await roomFor(false))) { skipped++; break; }
        const date = subscriptionDate(s)!;
        subsCategory ??= await autoPayCategory(owner, ["Subscriptions", "Subscription"]);
        const done = await prisma.$transaction(async (tx) => {
          const claimed = await tx.subscription.updateMany({
            where: { id: s.id, nextBillingDate: s.nextBillingDate, nextRenewal: s.nextRenewal },
            data: { nextBillingDate: s.nextBillingDate ? nextDate(s.nextBillingDate, s.billingCycle) : null, nextRenewal: s.nextRenewal ? nextDate(s.nextRenewal, s.billingCycle) : null },
          });
          if (!claimed.count) return false;
          await tx.expenseTransaction.create({ data: expense(s.name, s.amount, expenseDay(date, today, prefs.paidDate), subsCategory!) });
          return true;
        });
        if (done) subscriptions++;
      }
    }
  }

  await audit(null, "system", "cron.autopay", null, { accounts: users.length, bills, subscriptions, skipped });
  return { accounts: users.length, billsPaid: bills, subscriptionsPaid: subscriptions, skipped };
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
