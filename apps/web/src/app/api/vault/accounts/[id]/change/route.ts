import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, logVault, secretGate, vaultUser } from "@/lib/vault/guard";
import { readSealedEntry } from "@/lib/vault/keyRecord";
import { getVaultItem, updateVaultItem } from "@/lib/vaultActions";

// POST /api/vault/accounts/:id/change { reason, note?, viewPassword, password }
// -> validates reason and viewPassword, updates password, logs activity. A format-2 entry takes { sealed } instead of
// { password }: the browser seals the new password, with the old one in its history (ADR 0014).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const newPassword = body.password || body.newPassword || body.secretEnc || "";

  const gate = await secretGate(auth.userId, id, body);
  if (gate instanceof NextResponse) return gate;

  const current = await getVaultItem(id);
  if (!current.success || !current.item) return json({ error: "Account not found" }, 404);
  let result;
  if (current.item.format === 2) {
    const sealed = readSealedEntry(body.sealed);
    if (!sealed) return json({ error: "This entry is encrypted in your browser. Reload the page and try again.", reload: true }, 400);
    result = await updateVaultItem(id, { sealed });
  } else {
    result = await updateVaultItem(id, { password: String(newPassword) });
  }
  if (!result.success) return json({ error: result.error }, 400);

  const now = new Date();
  await prisma.vaultMeta.upsert({
    where: { itemId: id },
    create: { itemId: id, lastChangedBy: auth.userId, lastChangedAt: now },
    update: { lastChangedBy: auth.userId, lastChangedAt: now },
  });

  await logVault(auth.userId, id, "change", gate.reason, gate.note);
  return json({ ok: true, strength: "Strong" });
}

