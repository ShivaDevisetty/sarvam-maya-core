import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { batchSchema } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, ownsAccount, zodMessage } from "@/lib/expensesServer";
import { checkExpenseBatchQuota, USER_QUOTAS } from "@/lib/quotas";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/expenses/batch?accountId=&from=YYYY-MM-DD&to=YYYY-MM-DD - what the account already holds in those days, so
// the import preview can flag duplicates. ?history=1 - merchant and category of your transactions, so it can file each
// merchant where you usually do; the expense quota caps this list.
export async function GET(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const params = req.nextUrl.searchParams;
  if (params.has("history")) {
    const rows = await prisma.expenseTransaction.findMany({
      where: { userId, categoryId: { not: null } },
      orderBy: { date: "desc" },
      take: USER_QUOTAS.MAX_EXPENSES,
      select: { description: true, merchant: true, categoryId: true },
    });
    return NextResponse.json(rows.map((row) => ({ text: row.merchant || row.description, categoryId: row.categoryId })));
  }
  const accountId = params.get("accountId") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const realDay = (day: string) => DAY.test(day) && !Number.isNaN(new Date(`${day}T00:00:00.000Z`).getTime());
  if (!realDay(from) || !realDay(to)) return bad("from and to must be dates");
  if (!(await ownsAccount(userId, accountId))) return bad("That account does not belong to you");

  // &around=1 - the caller's own transactions in the account's currency from 90 days before to 3 days after, so the
  // preview can suggest refunds and own-account transfers (lib/statementCsv.ts, suggestMatches).
  if (params.has("around")) {
    const account = await prisma.expenseAccount.findFirst({ where: { id: accountId, userId }, select: { currency: true } });
    const start = new Date(`${from}T00:00:00.000Z`), end = new Date(`${to}T00:00:00.000Z`);
    if (!account) return bad("That account does not belong to you");
    const near = await prisma.expenseTransaction.findMany({
      where: { userId, currency: account.currency, date: { gte: new Date(start.getTime() - 90 * 86_400_000), lte: new Date(end.getTime() + 3 * 86_400_000) } },
      select: { date: true, type: true, amount: true, description: true, accountId: true, toAccountId: true, account: { select: { name: true } } },
      orderBy: { date: "desc" }, take: USER_QUOTAS.MAX_EXPENSES,
    });
    return NextResponse.json(near.map(({ account: own, ...row }) => ({ ...row, date: row.date.toISOString().slice(0, 10), amount: Number(row.amount), accountName: own.name })));
  }

  const rows = await prisma.expenseTransaction.findMany({
    where: { userId, accountId, date: { gte: new Date(`${from}T00:00:00.000Z`), lte: new Date(`${to}T00:00:00.000Z`) } },
    select: { date: true, amount: true, description: true },
  });
  return NextResponse.json(rows.map((row) => ({ date: row.date.toISOString().slice(0, 10), amount: Number(row.amount), description: row.description })));
}

// POST /api/expenses/batch { accountId, rows, importKey? } - adds every row or none (one createMany). With an importKey each
// row gets a save key from it and its line, so sending the same import again (a lost answer, a second press) adds only
// what isn't there: `inserted` counts the new rows and `already` the ones that were.
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const parsed = batchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const { accountId, rows, importKey } = parsed.data;

  // Transactions take the account's currency: its balance only counts rows in that currency.
  const account = await prisma.expenseAccount.findFirst({ where: { id: accountId, userId }, select: { currency: true } });
  if (!account) return bad("That account does not belong to you");

  const categories = await prisma.expenseCategory.findMany({
    where: { userId, id: { in: [...new Set(rows.map((row) => row.categoryId))] } },
    select: { id: true, isIncome: true },
  });
  const isIncome = new Map(categories.map((category) => [category.id, category.isIncome]));
  for (const row of rows) {
    if (!isIncome.has(row.categoryId)) return bad("That category does not belong to you");
    if (isIncome.get(row.categoryId) !== (row.type === "INCOME")) return bad(`"${row.description}" has the wrong kind of category`);
  }

  // What this import has added already: it doesn't count against the limit again, and it can't be sent to another account.
  const keyOf = (row: (typeof rows)[number]) => `import_${importKey}_${row.line}`;
  const there = importKey ? await prisma.expenseTransaction.findMany({ where: { userId, clientKey: { in: rows.map(keyOf) } }, select: { clientKey: true, accountId: true } }) : [];
  if (there.some((row) => row.accountId !== accountId)) return bad("These rows were already added to another account. Close this window and open the file again.", 409);
  // The same import sent twice at once: rows the other one added meanwhile are counted as there, once more, before refusing.
  const arrived = () => (importKey ? prisma.expenseTransaction.count({ where: { userId, accountId, clientKey: { in: rows.map(keyOf) } } }) : Promise.resolve(0));
  let quota = await checkExpenseBatchQuota(userId, rows.length - there.length);
  if (!quota.allowed && importKey) {
    const missing = rows.length - (await arrived());
    if (!missing) return NextResponse.json({ inserted: 0, already: rows.length }, { status: 201 });
    quota = await checkExpenseBatchQuota(userId, missing);
  }
  if (!quota.allowed) return bad(quota.error, 403);

  const { count } = await prisma.expenseTransaction.createMany({
    data: rows.map((row) => ({
      userId, accountId, currency: account.currency, type: row.type, description: row.description, categoryId: row.categoryId,
      amount: row.amount, date: new Date(`${row.date}T00:00:00.000Z`), tags: ["imported-statement"],
      ...(importKey ? { clientKey: keyOf(row) } : {}),
    })),
    skipDuplicates: !!importKey,
  });
  if (importKey && count < rows.length && (await arrived()) < rows.length) return bad("Some of these rows were added to another account just now. Look at your transactions before importing again.", 409);
  await log(userId, "imported", accountId, `Imported ${count} statement transaction${count === 1 ? "" : "s"}`);
  return NextResponse.json({ inserted: count, already: rows.length - count }, { status: 201 });
}
