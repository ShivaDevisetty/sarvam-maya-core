import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { transactionSchema } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, ownsAccount, ownsCategory, paymentData, transactionDto, zodMessage } from "@/lib/expensesServer";
import { checkExpenseQuota } from "@/lib/quotas";

const include = { category: { select: { id: true, name: true, icon: true, color: true } }, account: { select: { id: true, name: true, icon: true, color: true } }, toAccount: { select: { id: true, name: true, icon: true, color: true } } };

// GET /api/expenses/transactions?month=YYYY-MM&currency=USD|INR|ALL&categoryId=&accountId=&q=&take=&cursor=
export async function GET(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const params = req.nextUrl.searchParams;

  const month = params.get("month");
  const currency = params.get("currency");
  const categoryId = params.get("categoryId");
  const accountId = params.get("accountId");
  const q = params.get("q")?.trim();
  const take = Math.min(200, Math.max(1, Number(params.get("take")) || 100));
  const cursor = params.get("cursor");

  const where: Record<string, unknown> = { userId };
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1);
    where.date = { gte: start, lt: end };
  }
  if (currency && currency !== "ALL") where.currency = currency;
  if (categoryId) where.categoryId = categoryId;
  if (accountId) where.OR = [{ accountId }, { toAccountId: accountId }];
  if (q) where.AND = [{ OR: [{ description: { contains: q, mode: "insensitive" } }, { merchant: { contains: q, mode: "insensitive" } }, { tags: { has: q } }] }];

  const rows = await prisma.expenseTransaction.findMany({
    where, include, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  });
  return NextResponse.json(rows.map(transactionDto));
}

// POST /api/expenses/transactions
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const quota = await checkExpenseQuota(userId);
  if (!quota.allowed) return bad(quota.error, 403);

  const parsed = transactionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;
  // Quick Expense sends a key per save: the same key again (a double tap, a retry after a lost response) returns the
  // transaction it already saved instead of a second one.
  const saved = async () => data.clientKey ? prisma.expenseTransaction.findUnique({ where: { userId_clientKey: { userId, clientKey: data.clientKey } }, include }) : null;
  const already = await saved();
  if (already) return NextResponse.json(transactionDto(already), { status: 200 });

  if (!(await ownsAccount(userId, data.accountId))) return bad("That account does not belong to you");
  if (data.toAccountId && !(await ownsAccount(userId, data.toAccountId))) return bad("That destination account does not belong to you");
  if (data.categoryId) {
    if (!(await ownsCategory(userId, data.categoryId))) return bad("That category does not belong to you");
    const category = await prisma.expenseCategory.findUnique({ where: { id: data.categoryId }, select: { isIncome: true } });
    if (data.type === "INCOME" && !category!.isIncome) return bad("An income transaction needs an income category");
    if (data.type === "EXPENSE" && category!.isIncome) return bad("An expense transaction needs a spending category, not an income one");
  }

  const row = await prisma.expenseTransaction.create({
    data: {
      ...paymentData(data), clientKey: data.clientKey ?? null,
      userId, type: data.type, description: data.description, merchant: data.merchant || null,
      categoryId: data.categoryId || null, currency: data.currency, amount: data.amount, date: new Date(`${data.date}T00:00:00.000Z`),
      accountId: data.accountId, toAccountId: data.toAccountId || null, tags: data.tags, notes: data.notes || null,
      isRecurring: data.isRecurring, frequency: data.isRecurring ? data.frequency : null,
      recurringEnds: data.isRecurring && data.recurringEnds ? new Date(`${data.recurringEnds}T00:00:00.000Z`) : null,
    },
    include,
  }).catch(async (error: { code?: string }) => {
    if (error?.code === "P2002") return null; // the same key saved by a request running alongside this one
    throw error;
  });
  if (!row) {
    const winner = await saved();
    if (winner) return NextResponse.json(transactionDto(winner), { status: 200 });
    return bad("Couldn't save this transaction. Try again.", 409);
  }
  await log(userId, "created", row.id, `Added ${data.type.toLowerCase()} ${data.description}`);
  return NextResponse.json(transactionDto(row), { status: 201 });
}
