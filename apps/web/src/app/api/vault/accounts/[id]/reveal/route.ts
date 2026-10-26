import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, logVault, secretGate, vaultUser } from "@/lib/vault/guard";

// POST /api/vault/accounts/:id/reveal { reason, note?, viewPassword, mode: "show"|"copy", version?: string }
// -> validates reason and viewPassword, logs activity, returns encrypted payload for client-side WebCrypto decryption.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const mode = body.mode === "copy" ? "copy" : "show";
  const version = typeof body.version === "string" && /^(current|\d{1,2})$/.test(body.version) ? body.version : "current";

  const gate = await secretGate(auth.userId, id, body);
  if (gate instanceof NextResponse) return gate;

  const item = await prisma.vaultItem.findFirst({
    where: { id, userId: auth.ownerId },
  });
  if (!item) return json({ error: "Account not found" }, 404);

  await logVault(auth.userId, id, version === "current" ? mode : `${mode}-version`, gate.reason, gate.note);

  return json({
    ok: true,
    secretEnc: item.secretEnc,
    secretIv: item.secretIv,
    version,
  });
}

