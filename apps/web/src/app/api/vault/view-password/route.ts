import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { hasViewPassword, setViewPassword } from "@/lib/vault/secrets";

// GET /api/vault/view-password -> { set, blockedMinutes }
export async function GET() {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const row = await prisma.vaultViewSecret.findUnique({ where: { userId: auth.userId }, select: { lockedUntil: true } });
  const ms = (row?.lockedUntil?.getTime() ?? 0) - Date.now();
  return json({ set: await hasViewPassword(auth.userId), blockedMinutes: ms > 0 ? Math.ceil(ms / 60000) : 0 });
}

// PUT /api/vault/view-password { current?, next } -> set it (first time) or change it (needs the current one).
export async function PUT(request: Request) {
  const auth = await vaultUser({ unlocked: false });
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  const next = typeof body.next === "string" ? body.next : "";
  const result = await setViewPassword(auth.userId, next, typeof body.current === "string" ? body.current : null);
  if (!result.ok) return json({ error: result.error }, result.status);
  await logVault(auth.userId, null, "set-view-password");
  return json({ ok: true });
}
