import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, isAuthorizedUser, dataOwnerOf } from "@/lib/auth";
import { isUnread } from "@/lib/support";
import { prisma } from "@/lib/prisma";
import { USER_QUOTAS } from "@/lib/quotasCore";

export interface InAppAlert {
  id: string;
  module: "subscriptions" | "budget" | "health" | "system";
  level: "info" | "warning" | "danger";
  title: string;
  message: string;
  link: string;
  timestamp: string;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  const userId = (session?.user as any)?.id;

  if (!session?.user || !userId || !isAuthorizedUser(role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ownerId = await dataOwnerOf(userId);
  const now = new Date();
  const alerts: InAppAlert[] = [];

  try {
    // 1. Subscriptions: renewals in <= 3 days
    const in3Days = new Date(Date.now() + 3 * 86_400_000);
    const upcomingSubs = await prisma.subscription.findMany({
      where: {
        userId: ownerId,
        active: true,
        OR: [
          { nextBillingDate: { gte: now, lte: in3Days } },
          { nextRenewal: { gte: now, lte: in3Days } },
        ],
      },
    });

    for (const sub of upcomingSubs) {
      const dueDate = sub.nextBillingDate ?? sub.nextRenewal ?? now;
      const diffMs = dueDate.getTime() - now.getTime();
      const days = Math.max(0, Math.ceil(diffMs / 86_400_000));
      const dayText = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
      const amountStr = `${sub.currency === "INR" ? "₹" : "$"}${Number(sub.amount).toFixed(2)}`;

      alerts.push({
        id: `sub-${sub.id}-${dueDate.toISOString().slice(0, 10)}`,
        module: "subscriptions",
        level: days <= 1 ? "danger" : "warning",
        title: `Upcoming Renewal: ${sub.name}`,
        message: `${amountStr} renews ${dayText}.`,
        link: "/budget",
        timestamp: dueDate.toISOString(),
      });
    }

    // 2. Budget: a monthly budget's spending (its categories, or everything when it has none) reaching 80% or 100%
    const budgets = await prisma.expenseBudget.findMany({
      where: { userId: ownerId, period: "MONTHLY" },
      include: { categories: { select: { id: true } } },
    });

    if (budgets.length > 0) {
      const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const startOfMonth = monthStart.toISOString().slice(0, 10);
      const categorySpend = await prisma.expenseTransaction.groupBy({
        by: ["categoryId", "currency"],
        where: {
          userId: ownerId,
          type: "EXPENSE",
          date: { gte: monthStart },
        },
        _sum: {
          amount: true,
        },
      });

      for (const b of budgets) {
        const ids = new Set(b.categories.map((c) => c.id));
        const spent = categorySpend
          .filter((item) => item.currency === b.currency && (ids.size === 0 || (item.categoryId !== null && ids.has(item.categoryId))))
          .reduce((sum, item) => sum + Number(item._sum.amount ?? 0), 0);
        const budgetAmount = Number(b.amount);
        if (budgetAmount <= 0) continue;
        const ratio = spent / budgetAmount;
        const categoryName = b.name;

        if (ratio >= 1.0) {
          alerts.push({
            id: `budget-over-${b.id}-${startOfMonth}`,
            module: "budget",
            level: "danger",
            title: `Budget Exceeded: ${categoryName}`,
            message: `Spent ${Math.round(ratio * 100)}% of monthly envelope (${b.currency} ${budgetAmount.toFixed(2)}).`,
            link: "/budget",
            timestamp: now.toISOString(),
          });
        } else if (ratio >= 0.8) {
          alerts.push({
            id: `budget-warn-${b.id}-${startOfMonth}`,
            module: "budget",
            level: "warning",
            title: `Budget Alert: ${categoryName}`,
            message: `Spent ${Math.round(ratio * 100)}% of monthly envelope (${b.currency} ${budgetAmount.toFixed(2)}).`,
            link: "/budget",
            timestamp: now.toISOString(),
          });
        }
      }
    }

    // 3. Health: morning prompt if today's weigh-in has not been recorded
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const todayWeighIn = await prisma.bodyMeasurement.findFirst({
      where: {
        userId: ownerId,
        date: { gte: startOfToday, lte: endOfToday },
        weightKg: { not: null },
      },
    });

    if (!todayWeighIn) {
      alerts.push({
        id: `health-weighin-${now.toISOString().slice(0, 10)}`,
        module: "health",
        level: "info",
        title: "Morning Weigh-In Pending",
        message: "Log today's weight in Fitness to keep your 7-day trend accurate.",
        link: "/fitness",
        timestamp: now.toISOString(),
      });
    }

    // 4. System: soft quota warnings if approaching limits
    const [txCount, weighIns, dexa, docs, vaultCount] = await Promise.all([
      prisma.expenseTransaction.count({ where: { userId: ownerId } }),
      prisma.bodyMeasurement.count({ where: { userId: ownerId } }),
      prisma.dexaScan.count({ where: { userId: ownerId } }),
      prisma.healthDocument.count({ where: { userId: ownerId } }),
      prisma.vaultItem.count({ where: { userId } }),
    ]);
    const healthCount = weighIns + dexa + docs;

    if (txCount >= USER_QUOTAS.MAX_EXPENSES * 0.8) {
      alerts.push({
        id: `system-quota-tx-${Math.floor(txCount / 50)}`,
        module: "system",
        level: "warning",
        title: "Transaction Storage Warning",
        message: `You have used ${txCount} of ${USER_QUOTAS.MAX_EXPENSES} allowed transactions (${Math.round((txCount / USER_QUOTAS.MAX_EXPENSES) * 100)}%).`,
        link: "/settings",
        timestamp: now.toISOString(),
      });
    }

    if (healthCount >= USER_QUOTAS.MAX_HEALTH_RECORDS * 0.8) {
      alerts.push({
        id: `system-quota-health-${Math.floor(healthCount / 20)}`,
        module: "system",
        level: "warning",
        title: "Health Records Warning",
        message: `You have used ${healthCount} of ${USER_QUOTAS.MAX_HEALTH_RECORDS} health records.`,
        link: "/settings",
        timestamp: now.toISOString(),
      });
    }

    if (vaultCount >= USER_QUOTAS.MAX_VAULT_ITEMS * 0.8) {
      alerts.push({
        id: `system-quota-vault-${Math.floor(vaultCount / 10)}`,
        module: "system",
        level: "warning",
        title: "Vault Storage Warning",
        message: `You have stored ${vaultCount} of ${USER_QUOTAS.MAX_VAULT_ITEMS} credentials.`,
        link: "/settings",
        timestamp: now.toISOString(),
      });
    }

    // 5. Help: tickets waiting for an answer or for you to read one
    const staffed = isAdmin(role);
    const tickets = await prisma.supportTicket.findMany({
      where: staffed ? { status: "OPEN" } : { userId },
      take: 200,
      select: { userReadAt: true, adminReadAt: true, messages: { orderBy: { createdAt: "desc" }, take: 1, select: { senderRole: true, createdAt: true } } },
    });
    const unreadTickets = tickets.filter((ticket) => isUnread(ticket, ticket.messages[0], staffed)).length;
    if (unreadTickets > 0) {
      alerts.push({
        id: `support-${unreadTickets}-${tickets.length}`,
        module: "system",
        level: "info",
        title: staffed ? "Support tickets waiting" : "New reply from support",
        message: staffed ? `${unreadTickets} ticket${unreadTickets === 1 ? "" : "s"} need a reply.` : `You have ${unreadTickets} new ${unreadTickets === 1 ? "reply" : "replies"}. Open Help to read.`,
        link: staffed ? "/settings/users" : "/budget",
        timestamp: now.toISOString(),
      });
    }

    return NextResponse.json({ alerts, count: alerts.length });
  } catch (error) {
    console.error("Notifications fetch error:", error);
    return NextResponse.json({ alerts: [], count: 0 });
  }
}
