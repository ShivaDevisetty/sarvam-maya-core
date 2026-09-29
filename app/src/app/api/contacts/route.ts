import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bad, cleanBody, toDto } from "@/lib/bankingServer";
import { CONTACTS as cfg } from "@/lib/contactSections";

// Contacts & Network, under the FAMILY module permission. Same shape as the Banking/Fitness section routes.
async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const userId = (session.user as any).id as string;
  if (!(await canAccessModule(userId, (session.user as any).role, "FAMILY", needsWrite))) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: await dataOwnerOf(userId) };
}

const log = (userId: string, action: string, entityId: string, summary: string) => prisma.activityLog.create({ data: { userId, module: "FAMILY", action, entityId, summary } });

// GET /api/contacts
export async function GET() {
  const auth = await getUser();
  if (auth.error) return auth.error;
  const rows = await prisma.contact.findMany({ where: { userId: auth.userId }, orderBy: cfg.orderBy, take: 1000 });
  return NextResponse.json(rows.map((row) => toDto(cfg, row)));
}

// POST /api/contacts
export async function POST(req: NextRequest) {
  const auth = await getUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");
  const cleaned = await cleanBody(cfg, body, userId, false);
  if (cleaned.error) return bad(cleaned.error);
  const row = await prisma.contact.create({ data: { userId, ...(cleaned.data as any) } });
  await log(userId, "created", row.id, `Added contact ${row.name}`);
  return NextResponse.json(toDto(cfg, row), { status: 201 });
}

// PATCH /api/contacts { id, ...fields }
export async function PATCH(req: NextRequest) {
  const auth = await getUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");
  const existing = await prisma.contact.findFirst({ where: { id: body.id, userId } });
  if (!existing) return bad("Not found", 404);
  const cleaned = await cleanBody(cfg, body, userId, true);
  if (cleaned.error) return bad(cleaned.error);
  if (Object.keys(cleaned.data!).length === 0) return bad("Nothing to update");
  const row = await prisma.contact.update({ where: { id: existing.id }, data: cleaned.data as any });
  await log(userId, "updated", row.id, `Updated contact ${row.name}`);
  return NextResponse.json(toDto(cfg, row));
}

// DELETE /api/contacts?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getUser(true);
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
