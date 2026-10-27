import { NextResponse } from "next/server";
import { json, logVault, secretGate, vaultUser } from "@/lib/vault/guard";
import { getVaultItem } from "@/lib/vaultActions";

// POST /api/vault/accounts/:id/reveal { reason, note?, viewPassword, mode: "show"|"copy", version?: string }
// -> validates reason and viewPassword, logs activity, returns secret for the requested account.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const mode = body.mode === "copy" ? "copy" : "show";
  const version = typeof body.version === "string" && /^(current|\d{1,2})$/.test(body.version) ? body.version : "current";

  const gate = await secretGate(auth.userId, id, body);
  if (gate instanceof NextResponse) return gate;

  const result = await getVaultItem(id);
  if (!result.success || !result.item) return json({ error: "Account not found" }, 404);

  await logVault(auth.userId, id, version === "current" ? mode : `${mode}-version`, gate.reason, gate.note);

  return json({
    ok: true,
    password: result.item.password,
    notes: result.item.notes,
    uri: result.item.uri,
    secretEnc: result.item.password,
    version,
  });
}

