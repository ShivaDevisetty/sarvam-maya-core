import { NextResponse } from "next/server";
import { json, logVault, secretGate, vaultError, vaultUser } from "@/lib/vault/guard";

// POST /api/vault/accounts/:id/reveal { reason, note?, viewPassword, mode: "show"|"copy", version?: "current"|index }
// -> { password }. The browser hides it after 30 s (Show) or clears the clipboard after 30 s (Copy).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const mode = body.mode === "copy" ? "copy" : "show";
  const version = typeof body.version === "string" && /^(current|\d{1,2})$/.test(body.version) ? body.version : "current";
  const gate = await secretGate(auth.userId, id, body);
  if (gate instanceof NextResponse) return gate;
  try {
    const item = await auth.bw.item(id);
    const password = version === "current" ? item.login?.password : item.passwordHistory?.[Number(version)]?.password;
    if (password == null) return json({ error: "That version doesn't exist" }, 404);
    await logVault(auth.userId, id, version === "current" ? mode : `${mode}-version`, gate.reason, gate.note);
    return json({ password });
  } catch (e) {
    return vaultError(e);
  }
}
