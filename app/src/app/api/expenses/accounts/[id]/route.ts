import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { accountSchema } from "@/lib/expensesTypes";
import { accountDto, bad, getExpensesUser, iconColorFor, log, zodMessage } from "@/lib/expensesServer";

type Ctx = { params: Promise<{ id: string }> };

async function withLogo(row: any) {
  const file = row.logoFileId ? await prisma.fileRecord.findFirst({ where: { id: row.logoFileId, deletedAt: null }, select: { id: true } }) : null;
  return accountDto(row, file ? `/api/files/${file.id}` : null);
}

// PATCH /api/expenses/accounts/<id>
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const { id } = await params;

  const existing = await prisma.expenseAccount.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  const parsed = accountSchema.partial().safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;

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
    },
  }).catch((error: any) => (error?.code === "P2002" ? null : Promise.reject(error)));
  if (!row) return bad("You already have an account with that name", 409);

  await log(userId, "updated", row.id, `Updated account ${row.name}`);
  return NextResponse.json(await withLogo(row));
}

// DELETE /api/expenses/accounts/<id> - 409 if any transaction still references it, from either side
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getExpensesUser(true);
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
