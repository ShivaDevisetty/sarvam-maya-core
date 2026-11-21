// npm run check:vault (with the other vault checks) — the vault PIN's rules and crypto (lib/vault/pin.ts, lib/vault/crypto.ts).
import assert from "node:assert/strict";
import { fromB64, fromPin, isPin, open, pinKek, randomBytes, seal, toB64 } from "./crypto";
import { devicesToDrop, isPinProof, MAX_PIN_DEVICES, MAX_PIN_TRIES, pinLabel, triesLeft } from "./pin";

(async () => {
  // Only four digits make a PIN.
  assert.ok(isPin("0420"));
  for (const bad of ["123", "12345", "12a4", " 1234", "١٢٣٤"]) assert.equal(isPin(bad), false, bad);

  // Tries: five in a row, the fifth wrong one removes the PIN.
  assert.equal(MAX_PIN_TRIES, 5);
  assert.equal(triesLeft(1), 4);
  assert.equal(triesLeft(5), 0);
  assert.equal(triesLeft(9), 0);

  // A new device never hits a wall: past the limit the least recently used PIN goes (never used: the oldest set).
  const d = (id: string, used: string | null, set: string) => ({ id, lastUsedAt: used ? new Date(used) : null, createdAt: new Date(set) });
  assert.deepEqual(devicesToDrop([d("a", null, "2026-01-01")]), []);
  const full = Array.from({ length: MAX_PIN_DEVICES }, (_, i) => d(`n${i}`, `2026-03-${String(i + 10).padStart(2, "0")}`, "2026-01-01"));
  full[3] = d("stale", null, "2026-01-02"); // set long ago and never used
  assert.deepEqual(devicesToDrop(full), ["stale"]);
  assert.deepEqual(devicesToDrop(full, 3).length, MAX_PIN_DEVICES - 2);

  // Labels and proofs from the request are checked.
  assert.equal(pinLabel(undefined), "This device");
  assert.equal(pinLabel("  Chrome on Windows  "), "Chrome on Windows");
  assert.equal(pinLabel("x".repeat(200)).length, 60);
  assert.equal(isPinProof("short"), false);
  assert.equal(isPinProof(123), false);

  // The same PIN and salt give the same proof; another salt (another device) or PIN gives another.
  const salt = toB64(randomBytes(16));
  const a = await fromPin("2468", salt);
  const b = await fromPin("2468", salt);
  assert.equal(a.proof, b.proof);
  assert.ok(isPinProof(a.proof));
  assert.notEqual((await fromPin("2468", toB64(randomBytes(16)))).proof, a.proof);
  assert.notEqual((await fromPin("2469", salt)).proof, a.proof);
  assert.notEqual(a.proof, toB64(a.pinKey)); // the proof never reveals the PIN key

  // The secret opens only with both halves: the PIN key and the server's share.
  const share = randomBytes(32);
  const secret = new TextEncoder().encode('{"vk":"x","auth":"y"}');
  const sealed = await seal(await pinKek(a.pinKey, share), secret);
  assert.deepEqual(await open(await pinKek(b.pinKey, share), sealed), secret);
  await assert.rejects(open(await pinKek(a.pinKey, randomBytes(32)), sealed));
  await assert.rejects(open(await pinKek((await fromPin("2469", salt)).pinKey, share), sealed));
  assert.equal(fromB64(toB64(share)).length, 32);

  console.log("vault pin: all checks pass");
})().catch((e) => { console.error(e); process.exit(1); });
