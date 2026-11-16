import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, getBankingUser } from "@/lib/bankingServer";
import { iconColorFor } from "@/lib/expensesServer";
import { checkExpenseBatchQuota } from "@/lib/quotas";
import { MOVE_CURRENCIES, isMoneyIn, movable, uniqueCategoryName } from "@/lib/wealthCore";

export const runtime = "nodejs";
export const maxDuration = 60;

// Wealth's own Transactions tab is retired (ADR 0021): its USD and INR rows move into Cashflow, then a later release
// drops the old `transactions` table once it's empty. Rows in other currencies stay behind, listed so the owner can
// delete them (DELETE /api/banking/transactions?id=). Admin only, like the rest of Wealth.
class MovedAlready extends Error {}
const label = (r: { merchant: string | null; category: string }) => (r.merchant || r.category || "Uncategorized").trim();

// GET /api/banking/legacy-transactions -> { rows, from, to, currencies: { USD: n, ... }, unsupported: ["EUR", ...],
//   left: [{ id, date, label, amount, currency }] (up to 50 rows that can't move), categories: [{ name, income, rows,
//   match }] } (match: the Cashflow category a movable row lands in, or null for a new one)
export async function GET() {
  const auth = await getBankingUser("transactions");
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const rows = await prisma.transaction.findMany({ where: { userId }, select: { id: true, currency: true, category: true, merchant: true, amount: true, type: true, date: true }, orderBy: { date: "asc" } });
  const existing = await prisma.expenseCategory.findMany({ where: { userId }, select: { name: true, isIncome: true } });
  const currencies: Record<string, number> = {};
  const groups = new Map<string, { name: string; income: boolean; rows: number }>();
  for (const r of rows) {
    currencies[r.currency] = (currencies[r.currency] ?? 0) + 1;
    if (!movable(r.currency)) continue;
    const income = isMoneyIn(r.type), name = (r.category || "Uncategorized").trim(), key = `${income}:${name.toLowerCase()}`;
    const g = groups.get(key) ?? { name, income, rows: 0 };
    g.rows += 1;
    groups.set(key, g);
  }
  const match = (g: { name: string; income: boolean }) => existing.find((c) => c.isIncome === g.income && c.name.toLowerCase() === g.name.toLowerCase())?.name ?? null;
  return NextResponse.json({
    rows: rows.length, from: rows[0]?.date.toISOString().slice(0, 10) ?? null, to: rows.at(-1)?.date.toISOString().slice(0, 10) ?? null, currencies,
    unsupported: Object.keys(currencies).filter((c) => !movable(c)),
    left: rows.filter((r) => !movable(r.currency)).slice(0, 50).map((r) => ({ id: r.id, date: r.date.toISOString().slice(0, 10), label: label(r).slice(0, 80), amount: Number(r.amount), currency: r.currency })),
    categories: [...groups.values()].sort((a, b) => b.rows - a.rows).map((g) => ({ ...g, match: match(g) })),
  });
}

// POST /api/banking/legacy-transactions { accounts: { USD?: cashflowAccountId, INR?: cashflowAccountId } }
//   -> { moved }: every USD and INR row copied into Cashflow (its category matched by name, or created) and removed from
//   the old table, all in one database transaction, so a failure leaves both tables as they were and a retry can't
//   duplicate. 409 when another move got there first.
export async function POST(req: NextRequest) {
  const auth = await getBankingUser("transactions");
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  const asked = body?.accounts && typeof body.accounts === "object" ? body.accounts as Record<string, unknown> : null;
  if (!asked) return bad("Pick a Cashflow account for each currency");

  const rows = await prisma.transaction.findMany({ where: { userId, currency: { in: [...MOVE_CURRENCIES] } } });
  if (!rows.length) return NextResponse.json({ moved: 0 });

  // One of this owner's open Cashflow accounts per currency the rows use, in that currency.
  const accountFor: Record<string, string> = {};
  for (const cur of new Set(rows.map((r) => r.currency))) {
    const id = asked[cur];
    if (typeof id !== "string") return bad(`Pick a Cashflow account for the ${cur} rows`);
    const account = await prisma.expenseAccount.findFirst({ where: { id, userId, archived: false, currency: cur as (typeof MOVE_CURRENCIES)[number] }, select: { id: true } });
    if (!account) return bad(`Pick one of your ${cur} accounts in Cashflow`);
    accountFor[cur] = account.id;
  }
  const quota = await checkExpenseBatchQuota(userId, rows.length);
  if (!quota.allowed) return bad(quota.error, 403);

  const moved = await prisma.$transaction(async (tx) => {
    // Remove the old rows first: a second move running at the same time waits on them here, then finds them gone and
    // rolls back instead of copying them twice.
    const { count: removed } = await tx.transaction.deleteMany({ where: { userId, id: { in: rows.map((r) => r.id) } } });
    if (removed !== rows.length) throw new MovedAlready();
    // Categories: matched by name and direction, or created once each under a name no other category has.
    const categories = await tx.expenseCategory.findMany({ where: { userId }, select: { id: true, name: true, isIncome: true } });
    const idFor = new Map(categories.map((c) => [`${c.isIncome}:${c.name.toLowerCase()}`, c.id]));
    const taken = categories.map((c) => c.name);
    const keyOf = (r: { type: string; category: string }) => `${isMoneyIn(r.type)}:${(r.category || "Uncategorized").trim().slice(0, 60).toLowerCase()}`;
    for (const r of rows) {
      const key = keyOf(r);
      if (idFor.has(key)) continue;
      const income = isMoneyIn(r.type), wanted = (r.category || "Uncategorized").trim().slice(0, 60);
      const name = uniqueCategoryName(wanted, income, taken);
      const created = await tx.expenseCategory.create({ data: { userId, name, group: income ? "Income" : "Other", isIncome: income, ...iconColorFor(wanted) } });
      taken.push(name);
      idFor.set(key, created.id);
    }
    const { count } = await tx.expenseTransaction.createMany({
      data: rows.map((r) => {
        const income = isMoneyIn(r.type);
        return {
          userId, accountId: accountFor[r.currency], currency: r.currency as (typeof MOVE_CURRENCIES)[number], type: income ? "INCOME" as const : "EXPENSE" as const,
          description: label(r).slice(0, 120), merchant: r.merchant?.slice(0, 80) ?? null, categoryId: idFor.get(keyOf(r))!,
          amount: Math.abs(Number(r.amount)), date: r.date, tags: ["moved-from-wealth"],
          notes: [r.note, r.type === "transfer" ? "Was a transfer in Wealth" : null, "Moved from Wealth"].filter(Boolean).join(" · ").slice(0, 500),
        };
      }),
    });
    return count;
  }, { timeout: 45000 }).catch((error) => (error instanceof MovedAlready ? null : Promise.reject(error)));
  if (moved === null) return bad("They're already being moved, or were just moved. Reload to check.", 409);

  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "updated", entityId: "legacy-transactions", summary: `Moved ${moved} transactions from Wealth into Cashflow` } });
  return NextResponse.json({ moved });
}
