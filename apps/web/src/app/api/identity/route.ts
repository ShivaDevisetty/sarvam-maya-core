import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EXPIRY_KINDS, IDENTITY_STATUSES } from "@/lib/identityTypes";
import { REVIEW_STATES } from "@/lib/identityFindings";
import { shelfOf } from "@/lib/fileKinds";

// Proofs as the page needs them (newest first); category follows the Files shelf rules.
const withProofs = { proofs: { where: { deletedAt: null }, select: { id: true, fileName: true, mimeType: true, category: true, sizeBytes: true, createdAt: true, hidden: true, folder: true }, orderBy: { createdAt: "desc" as const } } };
const shapeProofs = <T extends { proofs: { fileName: string; mimeType: string; category: string }[] }>(record: T) => ({ ...record, proofs: record.proofs.map((f) => ({ ...f, category: shelfOf(f) })) });

async function getUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const userId = (session.user as any).id as string;
  const role = (session.user as any).role;

  const allowed = isAdmin(role);
  if (!allowed) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: await dataOwnerOf(userId) };
}

const bad = (message: string) => NextResponse.json({ error: message }, { status: 400 });

// Accepts "YYYY-MM-DD" (or a full ISO string); returns null for empty, undefined for invalid.
function parseDate(value: unknown): Date | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function trimOrNull(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

// GET /api/identity - this user's saved rows plus previously used custom types (for the combobox)
export async function GET() {
  const auth = await getUser();
  if (auth.error) return auth.error;

  const records = await prisma.identityRecord.findMany({
    where: { userId: auth.userId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: withProofs,
  });

  const customTypes = [...new Set(records.map((r) => r.identityType))];
  return NextResponse.json({ records: records.map(shapeProofs), customTypes });
}

// POST /api/identity - save the whole table: upsert filled rows, delete rows cleared to blank
export async function POST(req: NextRequest) {
  const auth = await getUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!Array.isArray(body)) return bad("Expected an array of rows");

  type Clean = { identityType: string; isCustomType: boolean; idNumber: string | null; issueDate: Date | null; expiryDate: Date | null; expiryKind: string; status: string | null; notes: string | null; sortOrder: number };
  const rows: Clean[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < body.length; i++) {
    const row = body[i] ?? {};
    const identityType = typeof row.identityType === "string" ? row.identityType.trim() : "";
    if (!identityType) return bad(`Row ${i + 1}: Identity Type is required`);
    const key = identityType.toLowerCase();
    if (seen.has(key)) return bad(`Row ${i + 1}: "${identityType}" appears more than once`);
    seen.add(key);

    const idNumber = trimOrNull(row.idNumber);

    const issueDate = parseDate(row.issueDate);
    let expiryDate = parseDate(row.expiryDate);
    if (issueDate === undefined) return bad(`${identityType}: Issue Date is not a valid date`);
    if (expiryDate === undefined) return bad(`${identityType}: Expiry Date is not a valid date`);

    const expiryKind = row.expiryKind ?? "date";
    if (!EXPIRY_KINDS.includes(expiryKind)) return bad(`${identityType}: Expiry option must be one of ${EXPIRY_KINDS.join(", ")}`);
    if (expiryKind !== "date" && expiryDate) return bad(`${identityType}: Expiry Date must be empty when the expiry option is not "date"`);
    if (expiryKind !== "date") expiryDate = null;
    if (issueDate && expiryDate && expiryDate < issueDate) return bad(`${identityType}: Expiry Date cannot be earlier than Issue Date`);

    const status = trimOrNull(row.status);
    if (status && !(IDENTITY_STATUSES as readonly string[]).includes(status)) return bad(`${identityType}: Status must be one of ${IDENTITY_STATUSES.join(", ")}`);

    rows.push({ identityType, isCustomType: true, idNumber, issueDate, expiryDate, expiryKind, status, notes: trimOrNull(row.notes), sortOrder: Number.isInteger(row.sortOrder) ? row.sortOrder : i });
  }

  const before = new Set((await prisma.identityRecord.findMany({ where: { userId }, select: { identityType: true } })).map((r) => r.identityType.toLowerCase()));
  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const blank = !row.idNumber && !row.issueDate && !row.expiryDate && row.expiryKind === "date" && !row.status;
      if (blank) {
        await tx.identityRecord.deleteMany({ where: { userId, identityType: row.identityType } });
        continue;
      }
      await tx.identityRecord.upsert({
        where: { userId_identityType: { userId, identityType: row.identityType } },
        update: { ...row },
        create: { userId, ...row },
      });
    }
  });
  const added = await prisma.identityRecord.findMany({ where: { userId, identityType: { in: rows.map((r) => r.identityType) } }, select: { id: true, identityType: true } });
  const activity = added
    .filter((r) => !before.has(r.identityType.toLowerCase()))
    .map((r) => ({ userId, module: "IDENTITY" as const, action: "created", entityId: r.id, summary: `Added ${r.identityType}` }));
  if (activity.length) await prisma.activityLog.createMany({ data: activity });

  const records = await prisma.identityRecord.findMany({
    where: { userId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: withProofs,
  });
  return NextResponse.json({ records: records.map(shapeProofs) });
}

// PATCH /api/identity - update one row's fields by id
export async function PATCH(req: NextRequest) {
  const auth = await getUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");

  const existing = await prisma.identityRecord.findFirst({ where: { id: body.id, userId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const issueDate = "issueDate" in body ? parseDate(body.issueDate) : existing.issueDate;
  let expiryDate = "expiryDate" in body ? parseDate(body.expiryDate) : existing.expiryDate;
  if (issueDate === undefined) return bad(`${existing.identityType}: Issue Date is not a valid date`);
  if (expiryDate === undefined) return bad(`${existing.identityType}: Expiry Date is not a valid date`);

  const expiryKind = "expiryKind" in body ? body.expiryKind : existing.expiryKind;
  if (!EXPIRY_KINDS.includes(expiryKind)) return bad(`${existing.identityType}: Expiry option must be one of ${EXPIRY_KINDS.join(", ")}`);
  if (expiryKind !== "date") expiryDate = null;
  if (issueDate && expiryDate && expiryDate < issueDate) return bad(`${existing.identityType}: Expiry Date cannot be earlier than Issue Date`);

  const status = "status" in body ? trimOrNull(body.status) : existing.status;
  if (status && !(IDENTITY_STATUSES as readonly string[]).includes(status)) return bad(`${existing.identityType}: Status must be one of ${IDENTITY_STATUSES.join(", ")}`);
  const idNumber = "idNumber" in body ? trimOrNull(body.idNumber) : existing.idNumber;
  // Renaming the type (one card saved at a time): it must stay unique for this user.
  let identityType = existing.identityType;
  if ("identityType" in body) {
    identityType = typeof body.identityType === "string" ? body.identityType.trim() : "";
    if (!identityType || identityType.length > 60) return bad("Document type is required (60 characters max)");
    const clash = await prisma.identityRecord.findFirst({ where: { userId, id: { not: existing.id }, identityType: { equals: identityType, mode: "insensitive" } } });
    if (clash) return bad(`You already have a "${clash.identityType}"`);
  }

  // State (Identity page): a listed value or null (= automatic). When the expiry changes it goes back to automatic,
  // unless this same save sets it.
  const expiryChanged = expiryKind !== existing.expiryKind || (expiryDate?.getTime() ?? null) !== (existing.expiryDate?.getTime() ?? null);
  let reviewState = expiryChanged ? null : existing.reviewState;
  if ("reviewState" in body) {
    reviewState = trimOrNull(body.reviewState);
    if (reviewState && !(REVIEW_STATES as readonly string[]).includes(reviewState)) return bad(`State must be one of ${REVIEW_STATES.join(", ")}`);
  }
  const notes = "notes" in body ? trimOrNull(body.notes) : existing.notes;

  const record = await prisma.identityRecord.update({
    where: { id: existing.id },
    data: { identityType, issueDate, expiryDate, expiryKind, status, idNumber, notes, reviewState },
  });
  // Activity log: which fields changed (never the number itself).
  const changed = [
    identityType !== existing.identityType && "name",
    idNumber !== existing.idNumber && "number",
    (issueDate?.getTime() ?? null) !== (existing.issueDate?.getTime() ?? null) && "issue date",
    expiryChanged && "expiry",
    notes !== existing.notes && "notes",
  ].filter(Boolean) as string[];
  if (reviewState !== existing.reviewState && "reviewState" in body) changed.push(`state → ${reviewState ?? "automatic"}`);
  if (changed.length) await prisma.activityLog.create({ data: { userId, module: "IDENTITY", action: "updated", entityId: existing.id, summary: `Changed ${changed.join(", ")}` } });
  return NextResponse.json(shapeProofs(await prisma.identityRecord.findUniqueOrThrow({ where: { id: record.id }, include: withProofs })));
}

// DELETE /api/identity?id=... - remove one row
export async function DELETE(req: NextRequest) {
  const auth = await getUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");

  const existing = await prisma.identityRecord.findFirst({ where: { id, userId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.identityRecord.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
