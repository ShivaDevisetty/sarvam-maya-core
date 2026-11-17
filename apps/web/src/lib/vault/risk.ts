// Password strength and account risk for the Password Vault. One function for the browser (the live meter on a
// password being typed) and the server (stored passwords, while the vault is unlocked; only the results are kept).
// Rules: VAULT prompt section 8.

export type Strength = { score: 0 | 1 | 2 | 3 | 4; label: "Very weak" | "Weak" | "Fair" | "Good" | "Strong"; risk: "High" | "Medium" | "Low"; tips: string[] };
export type RiskLevel = "High" | "Medium" | "Low";

const COMMON = ["password", "123456", "qwerty", "admin", "welcome", "letmein", "iloveyou", "abc123", "111111", "monkey", "home", "login", "dragon", "football", "sunshine", "master"];
const SEQUENCES = ["0123456789", "abcdefghijklmnopqrstuvwxyz", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
const LABELS: Strength["label"][] = ["Very weak", "Weak", "Fair", "Good", "Strong"];

// A run of 4 (aaaa is caught by the repeat rule) going up or down a sequence: 1234, abcd, qwer, 4321...
function hasSequence(pw: string) {
  const s = pw.toLowerCase();
  for (const seq of SEQUENCES) for (const line of [seq, [...seq].reverse().join("")]) for (let i = 0; i + 4 <= line.length; i++) if (s.includes(line.slice(i, i + 4))) return true;
  return false;
}

export function scorePassword(pw: string, reused = false): Strength {
  if (!pw) return { score: 0, label: "Very weak", risk: "High", tips: ["Enter a password"] };
  const tips: string[] = [];
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (pw.length >= 16) s++;
  if (kinds >= 3) s++;
  if (pw.length < 12) tips.push("Use at least 12 characters");
  if (kinds < 3) tips.push("Mix upper case, lower case, numbers and symbols");
  const lower = pw.toLowerCase();
  const word = COMMON.find((w) => lower.includes(w));
  if (word) { s -= 2; tips.push(`Contains a common word ("${word}")`); }
  if (/(.)\1\1/.test(pw) || hasSequence(pw)) { s -= 1; tips.push("Avoid repeated or sequential characters"); }
  if (reused) { s -= 2; tips.push("Used on another account: make it unique"); }
  const score = Math.max(0, Math.min(4, s)) as Strength["score"];
  return { score, label: LABELS[score], risk: score <= 1 ? "High" : score === 2 ? "Medium" : "Low", tips };
}

// Highest level wins. `ageDays` since the last change; `policyDays` null = never.
export function accountRisk(input: { strength: Strength; reused: boolean; twofaEnabled: boolean; ageDays: number; policyDays: number | null }): { level: RiskLevel; reasons: string[] } {
  const high: string[] = [], medium: string[] = [];
  if (input.strength.score <= 1) high.push(`Password is ${input.strength.label.toLowerCase()}`);
  if (input.reused) high.push("Password is reused on another account");
  if (!input.twofaEnabled) medium.push("Two-step verification is off");
  if (input.strength.score === 2) medium.push("Password is only fair");
  if (input.policyDays !== null && input.ageDays > input.policyDays) medium.push(`Not changed for ${input.ageDays} days (policy: every ${input.policyDays})`);
  if (high.length) return { level: "High", reasons: [...high, ...medium] };
  if (medium.length) return { level: "Medium", reasons: medium };
  return { level: "Low", reasons: ["Strong, unique password with two-step on"] };
}

// "90" / "180" / "365" / "never" (pd_change_policy_days) -> days or null
// The risk badge for a row, worked out on the server so a password isn't sent just to score it.
// `known`: what the caller can see of the entry (the browser, once it opens a sealed entry); the server can't.
export function passwordRisk(password: string, updatedAt: string | Date, known: { twofaEnabled?: boolean; policyDays?: number | null } = {}) {
  const strength = scorePassword(password);
  const ageDays = Math.max(0, Math.floor((Date.now() - new Date(updatedAt).getTime()) / 86_400_000));
  return { ...accountRisk({ strength, reused: false, twofaEnabled: !!known.twofaEnabled, ageDays, policyDays: known.policyDays ?? null }), strength: strength.label };
}

export const policyDays = (value: string | null | undefined) => (value && /^\d+$/.test(value) ? Number(value) : null);

// The accounts table's one-line why under the risk badge: accountRisk's reasons in a word each ("Weak · No 2-step").
// A healthy account (Low) gets "".
export function riskWhy(reasons: string[]): string {
  const words = reasons.map((r) => {
    if (r.startsWith("Password is reused")) return "Reused";
    if (r.startsWith("Password is only fair")) return "Fair";
    if (r.startsWith("Password is ")) return r.slice(12, 13).toUpperCase() + r.slice(13);
    if (r.startsWith("Two-step verification is off")) return "No 2-step";
    if (r.startsWith("Not changed for")) return "Old";
    return null;
  });
  return words.filter(Boolean).join(" · ");
}
