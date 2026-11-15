import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { decryptField } from "@/lib/fieldCrypto";
import { bad, delegates, getBankingUser, getSection, revealAllowed } from "@/lib/bankingServer";

// POST /api/banking/<section>/<id>/reveal { field, password } - show one locked value after the user re-enters their password
export async function POST(req: NextRequest, { params }: { params: Promise<{ section: string; id: string }> }) {
  const { section, id } = await params;
  const cfg = getSection(section);
  if (!cfg) return bad("Unknown section", 404);
  const auth = await getBankingUser(cfg.key);
  if (auth.error) return auth.error;
  const userId = auth.userId!; // data owner
  const actorId = auth.actorId!; // whoever is signed in: their own password unlocks it

  const body = await req.json().catch(() => null);
  const field = cfg.fields.find((item) => item.kind === "secret" && item.key === body?.field);
  if (!field || typeof body?.password !== "string") return bad("field and password are required");

  if (!revealAllowed(actorId)) return bad("Too many wrong passwords. Try again in 10 minutes.", 429);
  const user = await prisma.user.findUnique({ where: { id: actorId }, select: { passwordHash: true } });
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
    revealAllowed(actorId, true);
    return bad("Password is incorrect", 403);
  }

  const row = await delegates[cfg.key].findFirst({ where: { id, userId } });
  const stored = row?.[`${field.key}Enc`];
  if (!stored) return bad("Nothing saved for that field", 404);

  let value: string;
  try { value = decryptField(stored); } catch { return bad("Could not decrypt: the encryption key does not match", 500); }

  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "revealed", entityId: id, summary: `Revealed ${field.label.toLowerCase()} of a ${cfg.singular}` } });
  return NextResponse.json({ value });
}
