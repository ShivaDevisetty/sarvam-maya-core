import { json, vaultUser } from "@/lib/vault/guard";
import { lockVault } from "@/lib/vault/session";

// POST /api/vault/lock { why?: "idle" } -> locks the vault in this browser.
export async function POST(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  await lockVault(auth.userId, body?.why === "idle" ? "idle" : "button");
  return json({ ok: true });
}
