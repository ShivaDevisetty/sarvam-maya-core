import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { accountSchema } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, zodMessage } from "@/lib/expensesServer";

// GET /api/expenses/accounts - every account, active first, sortOrder then name
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const [banks, cards, cash] = await Promise.all([
    prisma.bankAccount.findMany({ where: { userId }, orderBy: { accountName: "asc" } }),
    prisma.creditCard.findMany({ where: { userId }, orderBy: { cardName: "asc" } }),
    prisma.cashHolding.findMany({ where: { userId }, orderBy: { name: "asc" } }),
  ]);
  const rows = [
    ...banks.map((b) => ({ id: `accounts:${b.id}`, name: b.accountName, kind: "DEBIT", currency: b.currency, openingBalance: Number(b.currentBalance), icon: "bank", color: "#00b37e", logoUrl: null, sortOrder: 0, archived: false })),
    ...cards.map((c) => ({ id: `cards:${c.id}`, name: c.cardName, kind: "CREDIT", currency: c.currency, openingBalance: Number(c.currentBalance), icon: "card", color: "#0284c7", logoUrl: null, sortOrder: 1, archived: false })),
    ...cash.map((c) => ({ id: `cash:${c.id}`, name: c.name, kind: "CASH", currency: c.currency, openingBalance: Number(c.amount), icon: "cash", color: "#10b981", logoUrl: null, sortOrder: 2, archived: false })),
  ];
  return NextResponse.json(rows);
}

// POST /api/expenses/accounts - creates a Net Worth account
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const parsed = accountSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  const bank = await prisma.bankAccount.create({
    data: {
      userId,
      institution: data.name,
      accountName: data.name,
      accountType: data.kind === "SAVINGS" ? "savings" : "checking",
      currency: data.currency,
      currentBalance: data.openingBalance,
    },
  });
  await log(userId, "created", bank.id, `Added account ${bank.accountName}`);
  return NextResponse.json({
    id: `accounts:${bank.id}`,
    name: bank.accountName,
    kind: data.kind,
    currency: bank.currency,
    openingBalance: Number(bank.currentBalance),
    icon: "bank",
    color: "#00b37e",
    logoUrl: null,
    sortOrder: 0,
    archived: false,
  }, { status: 201 });
}
