import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getContactsUser as getUser, logContacts as log } from "@/lib/contactsServer";
import { bad, cleanBody, toDto } from "@/lib/bankingServer";
import { CONTACTS as cfg } from "@/lib/contactSections";

// Contacts. Same shape as the Banking/Fitness section routes; .vcf import/export is in ./vcf. `pinned` (Home's "Your
// circle", ADR 0018) is a yes/no outside the shared field engine, so it's read and written here.
const dto = (row: Parameters<typeof toDto>[1] & { pinned?: boolean }) => ({ ...toDto(cfg, row), pinned: row.pinned === true });
// GET /api/contacts
export async function GET() {
  const auth = await getUser();
  if (auth.error) return auth.error;
  const rows = await prisma.contact.findMany({ where: { userId: auth.userId }, orderBy: cfg.orderBy, take: 5000 });
  return NextResponse.json(rows.map(dto));
}

// POST /api/contacts
export async function POST(req: NextRequest) {
  const auth = await getUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");
  const cleaned = await cleanBody(cfg, body, userId, false);
  if (cleaned.error) return bad(cleaned.error);
  const row = await prisma.contact.create({ data: { userId, ...(cleaned.data as any) } });
  await log(userId, "created", row.id, `Added contact ${row.name}`);
  return NextResponse.json(dto(row), { status: 201 });
}

// PATCH /api/contacts { id, ...fields, pinned? }
export async function PATCH(req: NextRequest) {
  const auth = await getUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");
  const existing = await prisma.contact.findFirst({ where: { id: body.id, userId } });
  if (!existing) return bad("Not found", 404);
  const cleaned = await cleanBody(cfg, body, userId, true);
  if (cleaned.error) return bad(cleaned.error);
  const data: Record<string, unknown> = { ...cleaned.data! };
  if ("pinned" in body) {
    if (typeof body.pinned !== "boolean") return bad("pinned must be true or false");
    data.pinned = body.pinned;
  }
  if (Object.keys(data).length === 0) return bad("Nothing to update");
  const row = await prisma.contact.update({ where: { id: existing.id }, data: data as any });
  await log(userId, "updated", row.id, "pinned" in body && Object.keys(data).length === 1 ? `${row.pinned ? "Pinned" : "Unpinned"} ${row.name}` : `Updated contact ${row.name}`);
  return NextResponse.json(dto(row));
}

// DELETE /api/contacts?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");
  const existing = await prisma.contact.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);
  await prisma.contact.delete({ where: { id } });
  await log(userId, "deleted", id, `Deleted contact ${existing.name}`);
  return NextResponse.json({ ok: true });
}
