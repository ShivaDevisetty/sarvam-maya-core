// npm run check:exports: every model is either exported, owner by owner, or left out with a reason (exportModels.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EXPORTED, LEFT_OUT, mayImport, ownerWhere, withoutOmitted, withParent } from "./exportModels";

const schema = readFileSync(join(__dirname, "../../../prisma/schema.prisma"), "utf8");
const models = new Map([...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map((m) => [m[1], m[2]]));
assert.ok(models.size > 50, "the schema was read");
for (const name of models.keys()) assert.equal(Number(name in EXPORTED) + Number(name in LEFT_OUT), 1, `${name}: list it in EXPORTED or LEFT_OUT (lib/storage/exportModels.ts), in one of them`);
for (const name of [...Object.keys(EXPORTED), ...Object.keys(LEFT_OUT)]) assert.ok(models.has(name), `${name} isn't in the schema any more`);

// Columns whose name says they're sealed, secret or a key: each one in an exported model is named as sealed or omitted.
const SENSITIVE = /(Enc|Encrypted|Hash|Blind|Iv|Tag|[cC]iphertext|[tT]oken|[sS]ecret|[pP]assword|Key|[sS]alt|p256dh|endpoint)$/;
for (const [name, { parent, sealed = [], omit = [] }] of Object.entries(EXPORTED)) {
  const columns = [...models.get(name)!.matchAll(/^\s+(\w+)\s+(String|Bytes|Json)\b/gm)].map((m) => m[1]);
  for (const column of columns.filter((c) => SENSITIVE.test(c))) assert.ok(sealed.includes(column) || omit.includes(column), `${name}.${column} looks secret: name it as sealed or omit`);
  for (const column of [...sealed, ...omit]) assert.ok(columns.includes(column), `${name}.${column} isn't in the schema`);
  // Its owner: its own userId, or a required parent that is exported and has one.
  if (!parent) { assert.match(models.get(name)!, /^\s+userId\s+String\b(?!\?)/m, `${name} has no userId of its own`); continue; }
  const type = models.get(name)!.match(new RegExp(`^\\s+${parent}\\s+(\\w+)\\s+@relation`, "m"))?.[1];
  assert.ok(type && type in EXPORTED && !EXPORTED[type].parent, `${name}.${parent} must be a required, exported parent`);
}
// A list joined without a table of its own is in neither model's columns, so it has to be named as links.
for (const [name, body] of models) for (const [, field, type] of body.matchAll(/^\s+(\w+)\s+(\w+)\[\]/gm)) {
  if (name === type || !(name in EXPORTED && type in EXPORTED)) continue;
  const back = (models.get(type) ?? "").match(new RegExp(`^\\s+\\w+\\s+${name}\\[\\]`, "m"));
  if (back) assert.ok(EXPORTED[name]?.links?.field === field || EXPORTED[type]?.links?.model === name, `${name}.${field}: name it as links, on either side`);
}
for (const { links } of Object.values(EXPORTED)) if (links) assert.ok(links.model in EXPORTED);
for (const secret of ["InviteToken", "VaultViewSecret", "VaultItem", "VaultKey", "PushSubscription", "StorageConnection", "CalendarFeed", "User", "SupportMessage"]) {
  assert.ok(secret in LEFT_OUT, secret);
  assert.throws(() => ownerWhere(secret, "me"));
  assert.equal(mayImport(secret, { userId: "me" }, "me", "me"), false, `${secret} can't come in through a zip`);
}

assert.deepEqual(ownerWhere("Note", "me"), { userId: "me" });
assert.deepEqual(ownerWhere("LoanPayment", "me"), { loan: { userId: "me" } });
assert.deepEqual(withoutOmitted("ExpenseTransaction", { id: "1", clientKey: "k", paymentRefEnc: "x" }), { id: "1", paymentRefEnc: "x" });

// Import: the zip's own account only; an older zip, only the rows that are already this account's.
assert.equal(mayImport("Note", { userId: "me" }, "me", "me"), true);
assert.equal(mayImport("Note", { userId: "alice" }, "me", "me"), false, "a member's row in the zip");
assert.equal(mayImport("Note", { userId: "old-me" }, "old-me", "new-me"), true, "restored on a new dashboard");
assert.equal(mayImport("Note", { userId: "alice" }, "old-me", "new-me"), false);
assert.equal(mayImport("Note", { userId: "me" }, null, "me"), true, "an older zip");
assert.equal(mayImport("Note", { userId: "alice" }, null, "me"), false, "an older zip held every account's rows");
for (const userId of [undefined, null, "", 7]) assert.equal(mayImport("Note", { userId }, null, "me"), false);
assert.equal(mayImport("NotAModel", { userId: "me" }, "me", "me"), false);

// A payment or charge counts only with its own loan, entry or subscription.
const payments = [{ id: "p1", loanId: "mine" }, { id: "p2", loanId: "alices" }, { id: "p3" }, { id: "p4", loanId: null }, { id: "p5", loanId: 7 }];
assert.deepEqual(withParent(payments, "loanId", new Set(["mine"])).map((r) => r.id), ["p1"]);
assert.deepEqual(withParent(payments, "loanId", new Set()), []);

// The export and import go through these, and nothing in them reads a table without an owner.
const code = readFileSync(join(__dirname, "exportImport.ts"), "utf8");
assert.match(code.slice(code.indexOf("previewImport"), code.indexOf("applyImport")), /withParent\(/, "the preview counts only what Import would add");
assert.match(code.slice(code.indexOf("applyImport")), /contentProblem\(/, "a restored file is checked like an upload");
assert.doesNotMatch(code, /!r\[fk\]/, "a row with an empty required link isn't kept");
assert.doesNotMatch(code, /findMany\(\s*\)/, "a query with no owner");
for (const call of code.match(/(?:prisma\.\w+|delegate\([^)]*\))\.findMany\((?:[^()]|\([^()]*\))*\)/g) ?? []) assert.match(call, /userId|ownerWhere|select: \{ id: true \}/, call);
console.log(`exports: ${Object.keys(EXPORTED).length} models exported, ${Object.keys(LEFT_OUT).length} left out, all checks pass`);
