import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { transactionSchema } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, ownsAccount, ownsCategory, transactionDto, zodMessage } from "@/lib/expensesServer";

const include = {
  category: { select: { id: true, name: true, icon: true, color: true } },
  bankAccount: { select: { id: true, accountName: true } },
  creditCard: { select: { id: true, cardName: true } },
  cashHolding: { select: { id: true, name: true } },
};

function parseAccount(accountId?: string | null) {
  if (!accountId) return {};
  if (accountId.startsWith("accounts:")) return { accountRef: accountId, bankAccountId: accountId.replace("accounts:", "") };
  if (accountId.startsWith("cards:")) return { accountRef: accountId, creditCardId: accountId.replace("cards:", "") };
  if (accountId.startsWith("cash:")) return { accountRef: accountId, cashHoldingId: accountId.replace("cash:", "") };
  return { accountRef: accountId };
}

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
  if (accountId) {
    where.OR = [
      { accountRef: accountId },
      { toAccountRef: accountId },
      { bankAccountId: accountId },
      { creditCardId: accountId },
      { cashHoldingId: accountId },
    ];
  }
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

  const parsed = transactionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  if (data.accountId && !(await ownsAccount(userId, data.accountId))) return bad("That account does not belong to you");
  if (data.toAccountId && !(await ownsAccount(userId, data.toAccountId))) return bad("That destination account does not belong to you");
  if (data.categoryId) {
    if (!(await ownsCategory(userId, data.categoryId))) return bad("That category does not belong to you");
    const category = await prisma.expenseCategory.findUnique({ where: { id: data.categoryId }, select: { isIncome: true } });
    if (data.type === "INCOME" && !category!.isIncome) return bad("An income transaction needs an income category");
    if (data.type === "EXPENSE" && category!.isIncome) return bad("An expense transaction needs a spending category, not an income one");
  }

  const accFields = parseAccount(data.accountId);
  const toAccRef = data.toAccountId || null;

  const row = await prisma.expenseTransaction.create({
    data: {
      userId, type: data.type, description: data.description, merchant: data.merchant || null,
      categoryId: data.categoryId || null, currency: data.currency, amount: data.amount, date: new Date(`${data.date}T00:00:00.000Z`),
      ...accFields, toAccountRef: toAccRef, tags: data.tags, notes: data.notes || null,
      isRecurring: data.isRecurring, frequency: data.isRecurring ? data.frequency : null,
      recurringEnds: data.isRecurring && data.recurringEnds ? new Date(`${data.recurringEnds}T00:00:00.000Z`) : null,
    },
    include,
  });
  await log(userId, "created", row.id, `Added ${data.type.toLowerCase()} ${data.description}`);
  return NextResponse.json(transactionDto(row), { status: 201 });
}
