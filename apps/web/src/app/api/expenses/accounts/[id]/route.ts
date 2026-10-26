import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { accountSchema } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, zodMessage } from "@/lib/expensesServer";

type Ctx = { params: Promise<{ id: string }> };

function parseAccountId(rawId: string) {
  if (rawId.startsWith("accounts:")) return { section: "accounts" as const, id: rawId.slice("accounts:".length) };
  if (rawId.startsWith("cards:")) return { section: "cards" as const, id: rawId.slice("cards:".length) };
  if (rawId.startsWith("cash:")) return { section: "cash" as const, id: rawId.slice("cash:".length) };
  return { section: "accounts" as const, id: rawId };
}

// PATCH /api/expenses/accounts/<id>
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id: rawId } = await params;
  const { section, id } = parseAccountId(rawId);

  const parsed = accountSchema.partial().safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  if (section === "accounts") {
    const existing = await prisma.bankAccount.findFirst({ where: { id, userId } });
    if (!existing) return bad("Not found", 404);
    const updated = await prisma.bankAccount.update({
      where: { id },
      data: {
        ...(data.name ? { accountName: data.name, institution: data.name } : {}),
        ...(data.currency ? { currency: data.currency } : {}),
        ...(data.openingBalance !== undefined ? { currentBalance: data.openingBalance } : {}),
      },
    });
    return NextResponse.json({
      id: `accounts:${updated.id}`,
      name: updated.accountName,
      kind: "DEBIT",
      currency: updated.currency,
      openingBalance: Number(updated.currentBalance),
      icon: "bank",
      color: "#00b37e",
      logoUrl: null,
      sortOrder: 0,
      archived: false,
    });
  }

  return NextResponse.json({ ok: true });
}

// DELETE /api/expenses/accounts/<id> - 409 if any transaction still references it, from either side
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id: rawId } = await params;
  const { section, id } = parseAccountId(rawId);

  const inUse = await prisma.expenseTransaction.count({
    where: {
      userId,
      OR: [
        { accountRef: rawId }, { toAccountRef: rawId },
        { bankAccountId: id }, { creditCardId: id }, { cashHoldingId: id },
      ],
    },
  });
  if (inUse > 0) return bad(`Can't delete account: ${inUse} transaction(s) still reference it.`, 409);

  if (section === "accounts") await prisma.bankAccount.delete({ where: { id } });
  else if (section === "cards") await prisma.creditCard.delete({ where: { id } });
  else if (section === "cash") await prisma.cashHolding.delete({ where: { id } });

  await log(userId, "deleted", rawId, `Deleted account ${rawId}`);
  return NextResponse.json({ ok: true });
}
