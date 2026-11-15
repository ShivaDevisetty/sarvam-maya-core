import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, getBankingUser, getSection, SECTION_INCLUDE, toDto } from "@/lib/bankingServer";

// POST /api/banking/cashflow/<id>/payments { amount, paidOn, note? } - record a repayment.
// Deliberately does NOT create a Transaction: Cashflow is its own ledger.
export async function POST(req: NextRequest, { params }: { params: Promise<{ section: string; id: string }> }) {
  const { section, id } = await params;
  if (section !== "cashflow") return bad("Not found", 404);
  const auth = await getBankingUser("cashflow");
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const entry = await prisma.cashflowEntry.findFirst({ where: { id, userId }, include: { payments: true } });
  if (!entry) return bad("Not found", 404);

  const body = await req.json().catch(() => null);
  const amount = typeof body?.amount === "string" && body.amount.trim() ? Number(body.amount) : body?.amount;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6) return bad("Payment must be greater than 0, with at most 2 decimals");

  const paidOn = typeof body?.paidOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.paidOn) ? body.paidOn : null;
  if (!paidOn || Number.isNaN(Date.parse(paidOn))) return bad("Paid on must be a valid date");
  // ponytail: one day of slack, because the server runs on UTC and the user may be ahead of it (e.g. IST).
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  if (paidOn > tomorrow) return bad("Paid on cannot be in the future");

  const note = typeof body?.note === "string" && body.note.trim() ? body.note.trim().slice(0, 80) : null;

  const settled = entry.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const outstanding = Math.round((Number(entry.amount) - settled) * 100) / 100;
  if (amount > outstanding + 1e-9) return bad(`Only ${entry.currency} ${outstanding.toFixed(2)} is outstanding`);

  await prisma.cashflowPayment.create({ data: { entryId: entry.id, amount, paidOn: new Date(`${paidOn}T00:00:00.000Z`), note } });
  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "created", entityId: entry.id, summary: `Recorded a payment for ${entry.person}` } });

  const cfg = getSection("cashflow")!;
  const fresh = await prisma.cashflowEntry.findFirst({ where: { id: entry.id }, include: SECTION_INCLUDE.cashflow as { payments: true } });
  return NextResponse.json(toDto(cfg, fresh!), { status: 201 });
}
