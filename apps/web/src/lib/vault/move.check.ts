// Vault release 2a's rules (lib/vault/move.ts). Run: npm run check:vault
import assert from "node:assert/strict";
import { MAX_BATCH_CHARS, MOVE_BATCH, parseMoveBatch, payloadForSealing, sameSecret } from "./move";

const sealed = { ciphertext: "QUJDREVGR0hJSktMTU5PUFFSU1RVVldY", iv: "MTIzNDU2Nzg5MDEy" };
const item = (id: string) => ({ id, updatedAt: "2026-11-10T10:00:00.000Z", sealed });

// A good batch passes, copied field by field (nothing extra rides along).
const ok = parseMoveBatch({ items: [{ ...item("clx9k2b0q0000abc"), extra: "x" }] });
assert.ok(Array.isArray(ok));
assert.deepEqual(Object.keys(ok[0]).sort(), ["id", "sealed", "updatedAt"]);

// Everything else is refused as a whole.
assert.equal(parseMoveBatch(null), "No entries to move");
assert.equal(parseMoveBatch({ items: [] }), "No entries to move");
assert.equal(parseMoveBatch({ items: Array.from({ length: MOVE_BATCH + 1 }, (_, i) => item(`clx9k2b0q0000a${String(i).padStart(3, "0")}`)) }), `At most ${MOVE_BATCH} entries at a time`);
assert.equal(parseMoveBatch({ items: [{ ...item("x"), id: "short" }] }), "Each entry needs its id");
assert.equal(parseMoveBatch({ items: [{ ...item("clx9k2b0q0000abc"), id: "../../etc" }] }), "Each entry needs its id");
assert.equal(parseMoveBatch({ items: [item("clx9k2b0q0000abc"), item("clx9k2b0q0000abc")] }), "An entry is listed twice");
assert.equal(parseMoveBatch({ items: [{ ...item("clx9k2b0q0000abc"), updatedAt: "yesterday" }] }), "Each entry needs the updatedAt it was given");
assert.equal(parseMoveBatch({ items: [{ ...item("clx9k2b0q0000abc"), sealed: { ciphertext: "plain password", iv: sealed.iv } }] }), "Each entry needs a sealed value");
assert.equal(parseMoveBatch({ items: [{ ...item("clx9k2b0q0000abc"), sealed: undefined }] }), "Each entry needs a sealed value");
// Two large entries that together pass Vercel's body limit are refused (each alone would fit).
const big = "A".repeat(MAX_BATCH_CHARS / 2 + 4);
assert.equal(parseMoveBatch({ items: [{ ...item("clx9k2b0q0000abc"), sealed: { ...sealed, ciphertext: big } }, { ...item("clx9k2b0q0000abd"), sealed: { ...sealed, ciphertext: big } }] }), "This batch is too large; send fewer entries at a time");
// A plain secret in place of a sealed value is refused, as the account routes refuse one.
assert.equal(parseMoveBatch({ items: [{ id: "clx9k2b0q0000abc", updatedAt: "2026-11-10T10:00:00.000Z", password: "hunter2" }] }), "Each entry needs a sealed value");

// The sealed payload keeps every old field and starts an empty history.
const old = { password: "p", notes: "n", uri: "https://x", cardNumber: "4111", extraFields: { pin: "1234" } };
assert.deepEqual(payloadForSealing(old), { ...old, passwordHistory: [] });
assert.deepEqual(payloadForSealing({ password: "p", passwordHistory: [{ password: "q" }] }).passwordHistory, [{ password: "q" }]);

// The check after the move: the same secret, history aside.
assert.equal(sameSecret(old, payloadForSealing(old)), true);
assert.equal(sameSecret(old, { ...old, password: "changed" }), false);
assert.equal(sameSecret(old, { ...old, extraFields: { pin: "0000" } }), false);
assert.equal(sameSecret({ password: "p" }, { password: "p", notes: "" }), false);

console.log("vault move: all checks pass");
