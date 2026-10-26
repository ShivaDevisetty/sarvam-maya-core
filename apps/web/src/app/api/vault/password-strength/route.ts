import { json, vaultUser } from "@/lib/vault/guard";
import { scorePassword } from "@/lib/vault/risk";

// POST /api/vault/password-strength { password, itemId? } -> scores the password.
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  return json({ ...scorePassword(password, false), reused: false });
}
