import { json, vaultError, vaultUser } from "@/lib/vault/guard";
import { scorePassword } from "@/lib/vault/risk";

const RANDOM = { length: 16, uppercase: true, lowercase: true, number: true, special: true };
const PASSPHRASE = { passphrase: true, words: 3, separator: "-", capitalize: true, includeNumber: true };

// GET /api/vault/generate -> three suggestions from bw generate: two random 16-character passwords and one
// passphrase ("More suggestions" calls it again).
export async function GET() {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  try {
    const list = await Promise.all([auth.bw.generate(RANDOM), auth.bw.generate(RANDOM), auth.bw.generate(PASSPHRASE)]);
    return json({ suggestions: list.map((password, i) => ({ password, kind: i < 2 ? "Random" : "Passphrase", strength: scorePassword(password).label })) });
  } catch (e) {
    return vaultError(e);
  }
}
