import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { bad, getExpensesUser, log } from "@/lib/expensesServer";
import { isDateKey } from "@/lib/budgetPeriods";
import { SAMPLE_ACCOUNTS, SAMPLE_CATEGORIES, sampleCounts, sampleRecords, sampleTransactions, type SampleAccount, type SampleCategory } from "@/lib/budgetSampleCore";
import { checkSampleQuota } from "@/lib/quotas";

// Budget's sample data (ADR 0019 release 3), per account: Load writes lib/budgetSampleCore.ts's records tagged
// isSample in one transaction; Clear deletes exactly those (and transactions anyone added to the sample accounts).
const day = (key: string) => new Date(`${key}T00:00:00Z`);
// On while any sample record is left, so Clear stays offered even after some were deleted by hand.
async function isOn(userId: string) {
  const where = { userId, isSample: true };
  const counts = await Promise.all([
    prisma.expenseAccount.count({ where }), prisma.expenseCategory.count({ where }), prisma.expenseTransaction.count({ where }),
    prisma.expenseBudget.count({ where }), prisma.savingsGoal.count({ where }), prisma.subscription.count({ where }),
    prisma.bill.count({ where }), prisma.loan.count({ where }), prisma.cashflowEntry.count({ where }),
  ]);
  return counts.some((n) => n > 0);
}
// The browser's day, if it's within 2 days of the server's (time zones); otherwise the server's.
function todayFrom(asked: unknown) {
  const server = new Date().toISOString().slice(0, 10);
  if (!isDateKey(asked)) return server;
  return Math.abs(day(asked).getTime() - day(server).getTime()) <= 2 * 86_400_000 ? asked : server;
}

// GET /api/expenses/sample - { on }
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  return NextResponse.json({ on: await isOn(auth.userId!) });
}

// POST /api/expenses/sample { today: "YYYY-MM-DD" } - load it (nothing happens if it's already there)
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  if (await isOn(userId)) return NextResponse.json({ on: true });

  const body = await req.json().catch(() => null);
  const today = todayFrom(body?.today);

  const quota = await checkSampleQuota(userId, sampleCounts(today));
  if (!quota.allowed) return bad(quota.error, 403);
  // The sample's names must be free: an account's names and categories are unique per account.
  const [takenAccounts, takenCategories] = await Promise.all([
    prisma.expenseAccount.findMany({ where: { userId, name: { in: Object.values(SAMPLE_ACCOUNTS) } }, select: { name: true } }),
    prisma.expenseCategory.findMany({ where: { userId, name: { in: Object.values(SAMPLE_CATEGORIES).map((c) => c.name) } }, select: { name: true } }),
  ]);
  const taken = [...takenAccounts, ...takenCategories].map((row) => row.name);
  if (taken.length) return bad(`Rename ${taken.map((name) => `"${name}"`).join(", ")} first: the sample data uses ${taken.length === 1 ? "that name" : "those names"}.`, 409);

  const records = sampleRecords(today);
  try {
  await prisma.$transaction(async (tx) => {
    const accountKeys = Object.keys(SAMPLE_ACCOUNTS) as SampleAccount[];
    const madeAccounts = await tx.expenseAccount.createManyAndReturn({
      data: accountKeys.map((key) => ({ userId, name: SAMPLE_ACCOUNTS[key], currency: "USD" as const, kind: key === "savings" ? "SAVINGS" as const : "DEBIT" as const, icon: key === "savings" ? "piggy-bank" : "landmark", isSample: true })),
      select: { id: true, name: true },
    });
    const accounts = Object.fromEntries(accountKeys.map((key) => [key, madeAccounts.find((a) => a.name === SAMPLE_ACCOUNTS[key])!.id])) as Record<SampleAccount, string>;
    const categoryKeys = Object.keys(SAMPLE_CATEGORIES) as SampleCategory[];
    const madeCategories = await tx.expenseCategory.createManyAndReturn({
      data: categoryKeys.map((key) => ({ userId, name: SAMPLE_CATEGORIES[key].name, group: SAMPLE_CATEGORIES[key].group, isIncome: SAMPLE_CATEGORIES[key].isIncome, isSample: true })),
      select: { id: true, name: true },
    });
    const categories = Object.fromEntries(categoryKeys.map((key) => [key, madeCategories.find((c) => c.name === SAMPLE_CATEGORIES[key].name)!.id])) as Record<SampleCategory, string>;
    await tx.expenseTransaction.createMany({
      data: sampleTransactions(today).map((t) => ({
        userId, type: t.type, description: t.description, merchant: t.merchant, amount: t.amount, currency: "USD" as const, date: day(t.date),
        accountId: accounts[t.account], toAccountId: t.toAccount ? accounts[t.toAccount] : null, categoryId: t.category ? categories[t.category] : null, isSample: true,
      })),
    });
    for (const b of records.budgets) {
      await tx.expenseBudget.create({ data: { userId, name: b.name, amount: b.amount, currency: "USD", period: b.period, pinned: b.pinned, isSample: true, categories: { connect: b.categories.map((key) => ({ id: categories[key] })) } } });
    }
    await tx.savingsGoal.createMany({
      data: records.goals.map((g) => ({ userId, name: g.name, targetAmount: g.targetAmount, startAmount: g.startAmount, currency: "USD" as const, accountId: g.account ? accounts[g.account] : null, targetDate: g.targetDate ? day(g.targetDate) : null, isSample: true })),
    });
    await tx.subscription.createMany({ data: records.subscriptions.map((s) => ({ userId, name: s.name, amount: s.amount, currency: "USD", billingCycle: s.billingCycle, nextRenewal: day(s.nextRenewal), active: true, isSample: true })) });
    await tx.bill.createMany({ data: records.bills.map((b) => ({ userId, name: b.name, amount: b.amount, currency: "USD", dueDate: day(b.dueDate), recurring: b.recurring, isSample: true })) });
    await tx.loan.create({ data: { userId, ...records.loan, currency: "USD", isSample: true } });
    await tx.cashflowEntry.createMany({ data: records.owed.map((o) => ({ userId, ...o, currency: "USD", isSample: true })) });
  }, { timeout: 30_000 });
  } catch (error) {
    // A second Load at the same moment (another tab, the phone) lost the race on the unique names: it's loaded.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ on: true });
    throw error;
  }

  await log(userId, "created", "sample", "Loaded Budget's sample data");
  return NextResponse.json({ on: true }, { status: 201 });
}

// DELETE /api/expenses/sample - clear it
export async function DELETE() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  if (!(await isOn(userId))) return NextResponse.json({ on: false });

  const sampleAccounts = (await prisma.expenseAccount.findMany({ where: { userId, isSample: true }, select: { id: true } })).map((a) => a.id);
  await prisma.$transaction([
    // Transactions go first: an account with transactions can't be deleted. That includes any added to a sample account.
    prisma.expenseTransaction.deleteMany({ where: { userId, OR: [{ isSample: true }, { accountId: { in: sampleAccounts } }, { toAccountId: { in: sampleAccounts } }] } }),
    prisma.savingsGoal.deleteMany({ where: { userId, isSample: true } }),
    // The sample budgets, and any of the account's own made only of sample categories: with those gone it would
    // count all spending (the rule a category's own delete follows). A budget with other categories just loses them.
    prisma.expenseBudget.deleteMany({ where: { userId, OR: [{ isSample: true }, { categories: { some: { isSample: true }, every: { isSample: true } } }] } }),
    prisma.subscription.deleteMany({ where: { userId, isSample: true } }),
    prisma.bill.deleteMany({ where: { userId, isSample: true } }),
    prisma.loan.deleteMany({ where: { userId, isSample: true } }),
    prisma.cashflowEntry.deleteMany({ where: { userId, isSample: true } }), // their payments cascade
    // The account's own transactions in a sample category keep their other details and lose the category, as when
    // any category is deleted; a goal following one falls back to its starting amount.
    prisma.expenseCategory.deleteMany({ where: { userId, isSample: true } }),
    prisma.expenseAccount.deleteMany({ where: { userId, isSample: true } }),
  ]);
  await log(userId, "deleted", "sample", "Cleared Budget's sample data");
  return NextResponse.json({ on: false });
}
