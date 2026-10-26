import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, logVault, secretGate, vaultUser } from "@/lib/vault/guard";

// POST /api/vault/accounts/:id/attachment/open { attachmentId, reason, note?, viewPassword }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const gate = await secretGate(auth.userId, id, body);
  if (gate instanceof NextResponse) return gate;

  const item = await prisma.vaultItem.findFirst({
    where: { id, userId: auth.ownerId },
  });
  if (!item) return json({ error: "File not found" }, 404);

  await logVault(auth.userId, id, "open-file", gate.reason, gate.note);
  return json({
    ok: true,
    secretEnc: item.secretEnc,
    secretIv: item.secretIv,
  });
}

