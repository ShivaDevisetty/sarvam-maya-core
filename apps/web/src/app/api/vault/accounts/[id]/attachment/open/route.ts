import { NextResponse } from "next/server";
import { json, logVault, secretGate, vaultUser } from "@/lib/vault/guard";
import { getVaultItem } from "@/lib/vaultActions";

// POST /api/vault/accounts/:id/attachment/open { attachmentId, reason, note?, viewPassword }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const gate = await secretGate(auth.userId, id, body);
  if (gate instanceof NextResponse) return gate;

  const result = await getVaultItem(id);
  if (!result.success || !result.item) return json({ error: "File not found" }, 404);

  await logVault(auth.userId, id, "open-file", gate.reason, gate.note);
  return json({
    ok: true,
    password: result.item.password,
    notes: result.item.notes,
  });
}

