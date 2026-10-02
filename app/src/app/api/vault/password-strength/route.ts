import { json, vaultError, vaultUser } from "@/lib/vault/guard";
import { scorePassword } from "@/lib/vault/risk";

// POST /api/vault/password-strength { password, itemId? } -> the 4-bar meter, including whether the password is
// already used on another account or in any history (itemId = the account being changed, whose own current
// password doesn't count as reuse). Nothing is stored or logged.
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  const itemId = typeof body.itemId === "string" ? body.itemId : null;
  try {
    const items = await auth.bw.items();
    const reused = !!password && items.some((o) => (o.id !== itemId && o.login?.password === password) || (o.passwordHistory ?? []).some((h) => h.password === password));
    return json({ ...scorePassword(password, reused), reused });
  } catch (e) {
    return vaultError(e);
  }
}
