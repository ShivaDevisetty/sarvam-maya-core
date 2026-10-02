import { json, vaultUser } from "@/lib/vault/guard";
import { lockVault } from "@/lib/vault/session";

// POST /api/vault/lock { why?: "idle" } -> bw lock for this admin and forget the in-memory risk results.
export async function POST(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  await lockVault(auth.userId, body?.why === "idle" ? "idle" : "button");
  return json({ ok: true });
}
