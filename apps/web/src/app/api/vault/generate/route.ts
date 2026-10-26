import crypto from "crypto";
import { json, vaultUser } from "@/lib/vault/guard";
import { scorePassword } from "@/lib/vault/risk";

const WORDS = [
  "solar", "nebula", "quantum", "crystal", "matrix", "shield", "beacon", "falcon",
  "harbor", "timber", "summit", "canyon", "velvet", "zenith", "vertex", "glacier"
];

function generateRandom(length = 16): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
  const bytes = crypto.randomBytes(length);
  let res = "";
  for (let i = 0; i < length; i++) {
    res += chars[bytes[i] % chars.length];
  }
  return res;
}

function generatePassphrase(): string {
  const bytes = crypto.randomBytes(4);
  const picked = [
    WORDS[bytes[0] % WORDS.length],
    WORDS[bytes[1] % WORDS.length],
    WORDS[bytes[2] % WORDS.length],
  ].map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  const num = (bytes[3] % 90) + 10;
  return `${picked.join("-")}-${num}`;
}

// GET /api/vault/generate -> three suggestions: two random 16-character passwords and one passphrase.
export async function GET() {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const suggestions = [
    { password: generateRandom(16), kind: "Random", strength: "Strong" },
    { password: generateRandom(16), kind: "Random", strength: "Strong" },
    { password: generatePassphrase(), kind: "Passphrase", strength: "Strong" },
  ].map((s) => ({ ...s, strength: scorePassword(s.password).label }));

  return json({ suggestions });
}
