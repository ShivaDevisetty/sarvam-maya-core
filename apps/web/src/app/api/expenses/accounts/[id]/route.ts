import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { accountSchema } from "@/lib/expensesTypes";
import { accountDto, bad, getExpensesUser, iconColorFor, log, zodMessage } from "@/lib/expensesServer";
import { linkFits, liveSectionOf } from "@/lib/wealthCore";

type Ctx = { params: Promise<{ id: string }> };

async function withLogo(row: any) {
  const file = row.logoFileId ? await prisma.fileRecord.findFirst({ where: { id: row.logoFileId, deletedAt: null }, select: { id: true } }) : null;
  return accountDto(row, file ? `/api/files/${file.id}` : null);
}

// PATCH /api/expenses/accounts/<id>
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id } = await params;

  const existing = await prisma.expenseAccount.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  const parsed = accountSchema.partial().safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

  // Only bank, cash, savings and credit accounts count live in Wealth; a link must name one of this owner's typed Wealth
  // records in the same section (a card for a credit account) and currency (lib/wealthCore.ts).
  const kind = data.kind ?? existing.kind, currency = data.currency ?? existing.currency;
  if (data.includeInWealth && !liveSectionOf(kind)) return bad("Investment and loan accounts stay in Wealth as they are; only bank, cash, savings and credit accounts count live");
  if (data.wealthLinkRef) {
    const [section, refId] = data.wealthLinkRef.split(":");
    const target = section === "cards" ? await prisma.creditCard.findFirst({ where: { id: refId, userId }, select: { currency: true } }) : await prisma.bankAccount.findFirst({ where: { id: refId, userId }, select: { currency: true } });
    if (!linkFits(data.wealthLinkRef, kind, currency, target?.currency)) return bad("Link it to one of your Wealth " + (kind === "CREDIT" ? "cards" : "accounts") + " in the same currency");
  }

  if (data.logoFileId) {
    const owns = await prisma.fileRecord.findFirst({ where: { id: data.logoFileId, userId, deletedAt: null }, select: { id: true } });
    if (!owns) return bad("That uploaded file does not belong to you");
  }

  const iconColor = data.name || data.icon || data.color ? iconColorFor(data.name ?? existing.name, data.icon ?? existing.icon, data.color ?? existing.color) : undefined;

  const row = await prisma.expenseAccount.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.kind !== undefined ? { kind: data.kind } : {}),
      ...(data.currency !== undefined ? { currency: data.currency } : {}),
      ...(data.openingBalance !== undefined ? { openingBalance: data.openingBalance } : {}),
      ...(iconColor ?? {}),
      ...(data.logoFileId !== undefined ? { logoFileId: data.logoFileId ?? null } : {}),
      ...(data.archived !== undefined ? { archived: data.archived } : {}),
      ...(data.includeInWealth !== undefined ? { includeInWealth: data.includeInWealth, ...(data.includeInWealth ? {} : { wealthLinkRef: null }) } : {}),
      ...(data.wealthLinkRef !== undefined && data.includeInWealth !== false ? { wealthLinkRef: data.wealthLinkRef } : {}),
      // A new kind or currency no longer matches the record it was linked to; the owner picks again.
      ...(data.wealthLinkRef === undefined && ((data.kind && data.kind !== existing.kind) || (data.currency && data.currency !== existing.currency)) ? { wealthLinkRef: null } : {}),
    },
  }).catch((error: any) => (error?.code === "P2002" ? null : Promise.reject(error)));
  if (!row) return bad("You already have an account with that name", 409);

  await log(userId, "updated", row.id, `Updated account ${row.name}`);
  return NextResponse.json(await withLogo(row));
}

// DELETE /api/expenses/accounts/<id> - 409 if any transaction still references it, from either side
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id } = await params;

  const existing = await prisma.expenseAccount.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  const inUse = await prisma.expenseTransaction.count({ where: { userId, OR: [{ accountId: id }, { toAccountId: id }] } });
  if (inUse > 0) return bad(`Can't delete "${existing.name}": ${inUse} transaction${inUse === 1 ? "" : "s"} still reference it. Move or delete those first.`, 409);

  await prisma.expenseAccount.delete({ where: { id } });
  await log(userId, "deleted", id, `Deleted account ${existing.name}`);
  return NextResponse.json({ ok: true });
}
