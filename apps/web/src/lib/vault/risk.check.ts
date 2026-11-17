// Checks the vault's password strength and account risk rules. Run: npm run check:vault
import assert from "node:assert/strict";
import { accountRisk, passwordRisk, riskWhy, scorePassword } from "./risk";

// Strength
assert.equal(scorePassword("admin1234").risk, "High"); // common word + sequence
assert.equal(scorePassword("Summer2024!").label, "Fair"); // 11 chars, 4 kinds: 1 + 1 = 2
assert.equal(scorePassword("kV9#rT2!mQ7&xL4p").label, "Strong"); // 16 chars, 4 kinds
assert.equal(scorePassword("Maple-Orbit-Lantern-42").risk, "Low");
assert.equal(scorePassword("kV9#rT2!mQ7&xL4p", true).label, "Fair"); // reused: -2
assert.equal(scorePassword("aaabbbccc").risk, "High");
assert.equal(scorePassword("").score, 0);

const strong = scorePassword("kV9#rT2!mQ7&xL4p");
const base = { strength: strong, reused: false, twofaEnabled: true, ageDays: 10, policyDays: 180 };
// The five cases the prompt names
assert.equal(accountRisk({ ...base, strength: scorePassword("admin1234") }).level, "High"); // weak
assert.equal(accountRisk({ ...base, reused: true }).level, "High"); // reused
assert.equal(accountRisk({ ...base, twofaEnabled: false }).level, "Medium"); // 2-step off
assert.equal(accountRisk({ ...base, ageDays: 200 }).level, "Medium"); // overdue
assert.equal(accountRisk(base).level, "Low"); // healthy
assert.equal(accountRisk({ ...base, policyDays: null, ageDays: 9999 }).level, "Low"); // "never" policy
assert.ok(accountRisk({ ...base, reused: true, twofaEnabled: false }).reasons.length === 2);
// The table's short why
assert.equal(riskWhy(accountRisk({ ...base, strength: scorePassword("admin1234"), twofaEnabled: false }).reasons), "Very weak · No 2-step");
assert.equal(riskWhy(accountRisk({ ...base, reused: true }).reasons), "Reused");
assert.equal(riskWhy(accountRisk({ ...base, strength: scorePassword("Summer2024!"), ageDays: 200 }).reasons), "Fair · Old");
assert.equal(riskWhy(accountRisk(base).reasons), "");
// The browser passes what it sees of an opened entry; the server can't, so 2-step counts as off there
const strongPw = "kV9#rT2!mQ7&xL4p", recent = new Date(Date.now() - 10 * 86_400_000);
assert.equal(passwordRisk(strongPw, recent, { twofaEnabled: true }).level, "Low");
assert.equal(riskWhy(passwordRisk(strongPw, recent).reasons), "No 2-step");
assert.equal(riskWhy(passwordRisk(strongPw, recent, { twofaEnabled: true, policyDays: 5 }).reasons), "Old");
console.log("vault risk checks passed");
