import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, logVault, secretGate, vaultUser } from "@/lib/vault/guard";

// POST /api/vault/accounts/:id/change { reason, note?, viewPassword, secretEnc, secretIv }
// -> validates reason and viewPassword, updates encrypted secret, logs activity.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const { secretEnc, secretIv } = body;

  if (!secretEnc || !secretIv) {
    return json({ error: "Missing encrypted payload" }, 400);
  }

  const gate = await secretGate(auth.userId, id, body);
  if (gate instanceof NextResponse) return gate;

  const item = await prisma.vaultItem.findFirst({
    where: { id, userId: auth.ownerId },
  });
  if (!item) return json({ error: "Account not found" }, 404);

  const now = new Date();
  await prisma.vaultItem.update({
    where: { id },
    data: {
      secretEnc: String(secretEnc),
      secretIv: String(secretIv),
      updatedAt: now,
    },
  });

  await prisma.vaultMeta.upsert({
    where: { itemId: id },
    create: { itemId: id, lastChangedBy: auth.userId, lastChangedAt: now },
    update: { lastChangedBy: auth.userId, lastChangedAt: now },
  });

  await logVault(auth.userId, id, "change", gate.reason, gate.note);
  return json({ ok: true, strength: "Strong" });
}

