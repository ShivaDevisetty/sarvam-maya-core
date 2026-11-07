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

console.log("rotation checks passed");
