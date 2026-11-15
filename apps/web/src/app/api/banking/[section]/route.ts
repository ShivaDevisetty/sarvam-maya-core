import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BALANCE_KEY } from "@/lib/bankingSections";
import { SECTION_INCLUDE, bad, cleanBody, delegates, dropCurrentSnapshot, getBankingUser, getSection, interestProblem, isSnapshotSection, snapshotRecord, syncLoanBalance, toDto } from "@/lib/bankingServer";
import { claimLoanFiles, trashLoanFiles } from "@/lib/loanFiles";
import { removeModuleDocs } from "@/lib/moduleDocs";
import { checkBudgetRecordQuota } from "@/lib/quotas";

type Ctx = { params: Promise<{ section: string }> };

const noKey = () => bad("The server has no encryption key set (FIELD_ENCRYPTION_KEY), so locked fields cannot be saved", 503);

async function log(userId: string, action: string, id: string, summary: string) {
  await prisma.activityLog.create({ data: { userId, module: "BANKING", action, entityId: id, summary } });
}

// GET /api/banking/<section> - this user's records
export async function GET(_req: NextRequest, { params }: Ctx) {
  const cfg = getSection((await params).section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getBankingUser(cfg.key);
  if (auth.error) return auth.error;

  const rows = await delegates[cfg.key].findMany({ where: { userId: auth.userId }, orderBy: cfg.orderBy, take: 500, include: SECTION_INCLUDE[cfg.key] });
  return NextResponse.json(rows.map((row: any) => toDto(cfg, row)));
}

// POST /api/banking/<section> - add a record
export async function POST(req: NextRequest, { params }: Ctx) {
  const cfg = getSection((await params).section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getBankingUser(cfg.key);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  // Loans and owed/lent entries count towards Budget's records limit: members add them too (ADR 0019).
  if (cfg.key === "loans" || cfg.key === "cashflow") {
    const quota = await checkBudgetRecordQuota(userId);
    if (!quota.allowed) return bad(quota.error, 403);
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");

  let cleaned;
  try { cleaned = await cleanBody(cfg, body, userId, false); } catch { return noKey(); }
  if (cleaned.error) return bad(cleaned.error);
  const problem = cfg.key === "cashflow" ? interestProblem(cleaned.data!) : null;
  if (problem) return bad(problem);

  // An owed/lent entry or a loan may come with its documents (ADR 0020): uploaded files, linked in the same write.
  let attach = {};
  if (cfg.key === "cashflow" || cfg.key === "loans") {
    const files = await claimLoanFiles(userId, body.fileIds);
    if (files.error) return bad(files.error);
    if (files.ids!.length) attach = { attachments: { create: files.ids!.map((fileId) => ({ userId, fileId })) } };
  }

  const row = await delegates[cfg.key].create({ data: { userId, ...cleaned.data, ...attach }, include: SECTION_INCLUDE[cfg.key] });
  if (isSnapshotSection(cfg.key)) await snapshotRecord(userId, cfg.key, row);
  const dto = toDto(cfg, row);
  await log(userId, "created", row.id, `Added ${cfg.singular} ${cfg.title(dto as any)}`);
  return NextResponse.json(dto, { status: 201 });
}

// PATCH /api/banking/<section> - update fields of one record by id; leave a field out to keep it
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const cfg = getSection((await params).section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getBankingUser(cfg.key);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");

  const existing = await delegates[cfg.key].findFirst({ where: { id: body.id, userId }, include: SECTION_INCLUDE[cfg.key] });
  if (!existing) return bad("Not found", 404);

  let cleaned;
  try { cleaned = await cleanBody(cfg, body, userId, true); } catch { return noKey(); }
  if (cleaned.error) return bad(cleaned.error);
  if (Object.keys(cleaned.data!).length === 0) return bad("Nothing to update");
  if (cfg.key === "accounts" && "currentBalance" in cleaned.data!) cleaned.data!.lastUpdated = new Date();

  const problem = cfg.key === "cashflow" ? interestProblem({ ...existing, ...cleaned.data }) : null;
  if (problem) return bad(problem);
  if (cfg.key === "cashflow" && "amount" in cleaned.data!) {
    const settled = (existing.payments as { amount: unknown }[]).reduce((sum, p) => sum + Number(p.amount), 0);
    if (Number(cleaned.data!.amount) < settled) return bad(`Full amount cannot be below the ${settled.toFixed(2)} already paid`);
  }

  let row = await delegates[cfg.key].update({ where: { id: existing.id }, data: cleaned.data, include: SECTION_INCLUDE[cfg.key] });
  if (isSnapshotSection(cfg.key) && (BALANCE_KEY[cfg.key] in cleaned.data! || "currency" in cleaned.data!)) await snapshotRecord(userId, cfg.key, row);
  if (cfg.key === "loans") { // new terms rework a loan's balance from its payments
    await syncLoanBalance(userId, row.id);
    row = await delegates.loans.findFirst({ where: { id: row.id }, include: SECTION_INCLUDE.loans });
  }
  const dto = toDto(cfg, row);
  await log(userId, "updated", row.id, `Updated ${cfg.singular} ${cfg.title(dto as any)}`);
  return NextResponse.json(dto);
}

// DELETE /api/banking/<section>?id=... - also removes the record's documents and unlinks its transactions
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const cfg = getSection((await params).section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getBankingUser(cfg.key);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");

  const existing = await delegates[cfg.key].findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  const ref = `${cfg.key}:${id}`;
  await removeModuleDocs("financialDocument", userId, { ownerRef: ref }); // its files move to Files › Trash
  if (cfg.key === "cashflow") await trashLoanFiles(userId, { cashflowEntryId: id }); // and its proof and documents
  if (cfg.key === "loans") await trashLoanFiles(userId, { loanId: id });
  if (cfg.key !== "transactions") await prisma.transaction.updateMany({ where: { userId, accountRef: ref }, data: { accountRef: null } });
  await delegates[cfg.key].delete({ where: { id } });
  if (isSnapshotSection(cfg.key)) await dropCurrentSnapshot(userId, cfg.key, id);
  await log(userId, "deleted", id, `Deleted ${cfg.singular} ${cfg.title(toDto(cfg, existing) as any)}`);
  return NextResponse.json({ ok: true });
}
