// npm run check:rotate: the key-change script opens and re-seals every encrypted column the way lib/fieldCrypto.ts does.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { fieldKey } from "./backup-to-drive.mjs";
import { classify, COLUMNS, openField, openPayload, reseal, sealField, sealPayload } from "./reencrypt-fields.mjs";

const oldKey = fieldKey("a derived passphrase, not 32 bytes of base64"), newKey = fieldKey(randomBytes(32).toString("base64"));
const otherKey = fieldKey(randomBytes(32).toString("base64"));
const field = COLUMNS.find((c) => c.model === "bankAccount" && c.field === "accountNumberEnc");
const vault = COLUMNS.find((c) => c.model === "vaultItem");

// A "field" value sealed with the old key is re-sealed with the new one and still says the same thing.
const row = { id: "a1", accountNumberEnc: sealField("123456789", oldKey) };
assert.equal(classify(field, row, newKey, oldKey), "old");
const patched = { ...row, ...reseal(field, row, newKey, oldKey) };
assert.equal(classify(field, patched, newKey, oldKey), "new");
assert.equal(openField(patched.accountNumberEnc, newKey), "123456789");
assert.equal(classify(field, { id: "a2", accountNumberEnc: sealField("x", otherKey) }, newKey, oldKey), "unreadable", "a third key is unreadable");
assert.equal(classify(field, { id: "a3", accountNumberEnc: "plain text" }, newKey, oldKey), "unreadable", "an unsealed value is unreadable");

// A Vault payload (three hex columns) the same way.
const item = { id: "v1", ...sealPayload(JSON.stringify({ password: "hunter2" }), oldKey) };
assert.equal(classify(vault, item, newKey, oldKey), "old");
const vaultPatched = { ...item, ...reseal(vault, item, newKey, oldKey) };
assert.equal(classify(vault, vaultPatched, newKey, oldKey), "new");
assert.deepEqual(JSON.parse(openPayload(vaultPatched, newKey)), { password: "hunter2" });
assert.deepEqual(Object.keys(reseal(vault, item, newKey, oldKey)).sort(), ["authTag", "ciphertext", "iv"], "only the sealed columns are written");

// Every encrypted column in the schema (named *Enc, or VaultItem's ciphertext) is covered, so a new one can't be left
// behind when the key changes.
const schema = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
const inSchema = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].flatMap(([, model, body]) =>
  [...body.matchAll(/^\s+(\w+Enc|ciphertext)\s+String/gm)].map(([, f]) => `${model[0].toLowerCase()}${model.slice(1)}.${f}`));
assert.deepEqual(COLUMNS.map((c) => `${c.model}.${c.field}`).sort(), inSchema.sort(), "COLUMNS lists every encrypted column in prisma/schema.prisma");

// The restore test's key check (backup-fields.mjs): it samples every sealed column, skips browser-sealed Vault entries,
// and counts each row as opened (with either key) or failed, without printing any value.
const { sampleSql, tally } = await import("./backup-fields.mjs");
const sql = sampleSql(schema);
for (const c of COLUMNS) assert.ok(sql.includes(`'${c.model}.${c.field}'`), `the sample query covers ${c.model}.${c.field}`);
assert.ok(sql.includes(`FROM "vault_items" WHERE "ciphertext" IS NOT NULL AND "format" = 1`), "browser-sealed Vault entries are skipped");
assert.ok(sql.includes(`FROM "storage_connections"`) && sql.includes(`FROM "bank_accounts"`), "table names come from @@map");
// A backup made before vault_items.format: the filter is dropped (every entry was server-sealed then); a sealed column the
// backup doesn't have yet is skipped.
const older = sampleSql(schema, 20, (tc) => tc !== "vault_items.format" && tc !== "loans.loanNumberEnc");
assert.ok(older.includes(`FROM "vault_items" WHERE "ciphertext" IS NOT NULL LIMIT`), "no format filter on a backup without the column");
assert.ok(!older.includes("'loan.loanNumberEnc'"), "a sealed column the backup lacks is skipped");
const payload = sealPayload(JSON.stringify({ password: "x" }), newKey);
const counts = tally([
  `storageConnection.configEnc	field	${sealField("{}", newKey)}		`,
  `bankAccount.accountNumberEnc	field	${sealField("123", oldKey)}		`,
  `bankAccount.accountNumberEnc	field	${sealField("456", otherKey)}		`,
  `vaultItem.ciphertext	payload	${payload.ciphertext}	${payload.iv}	${payload.authTag}`,
  "",
], [newKey, oldKey]);
assert.deepEqual(counts["storageConnection.configEnc"], { ok: 1, failed: 0 });
assert.deepEqual(counts["bankAccount.accountNumberEnc"], { ok: 1, failed: 1 }, "the previous key opens it; a third key doesn't");
assert.deepEqual(counts["vaultItem.ciphertext"], { ok: 1, failed: 0 });
assert.deepEqual(counts["loan.loanNumberEnc"], { ok: 0, failed: 0 }, "a column with no rows counts nothing");

console.log("rotation checks passed");
