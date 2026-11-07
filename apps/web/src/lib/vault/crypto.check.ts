// Browser-side Vault encryption (crypto.ts) and the server's checks on what it sends (keyRecord.ts), under Node's
// WebCrypto. Run: npm run check:vault.
import assert from "node:assert/strict";
import {
  changeMasterPassword, createKeyring, formatRecoveryKey, fromB64, masterPasswordProblem, openEntry, parseRecoveryKey,
  passkeyKek, randomBytes, open, seal, sealEntry, toB64, unlockWithPassword, unlockWithRecovery,
} from "./crypto";
import { MIN_ITERATIONS, isAuth, readKeyRecord, readSealedEntry } from "./keyRecord";

async function main() {
  // Base64 and the recovery key's alphabet round-trip.
  const bytes = randomBytes(60_000);
  assert.deepEqual(fromB64(toB64(bytes)), bytes, "base64 round-trips large payloads");
  const rk = randomBytes(20);
  const text = formatRecoveryKey(rk);
  assert.match(text, /^([A-Z2-9]{4}-){7}[A-Z2-9]{4}$/, "recovery key: eight groups of four");
  assert.deepEqual(parseRecoveryKey(text.toLowerCase().replace(/-/g, " ")), rk, "parsing ignores case, spaces and dashes");
  assert.equal(parseRecoveryKey("ABCD-EFGH"), null, "a short key is refused");

  // A new vault (real iteration count, so the server's check is exercised as it will be).
  const pw = "plum orchard 47 kettles";
  const ring = await createKeyring(pw, MIN_ITERATIONS);
  assert.equal(ring.vaultKey.length, 32);
  assert.ok(isAuth(ring.auth), "the unlock proof has the shape the server expects");
  const full = readKeyRecord(ring.record as unknown as Record<string, unknown>, true);
  assert.notEqual(typeof full, "string", `the server accepts a real record: ${full}`);
  assert.equal(readKeyRecord({ ...ring.record, iterations: 1000 } as unknown as Record<string, unknown>, true), `Iterations must be ${MIN_ITERATIONS} to 5000000`);
  assert.equal(typeof readKeyRecord({ ...ring.record, wrappedKey: "not base64!" } as unknown as Record<string, unknown>, false), "string");

  // Unlocking: the right password gives the same key and proof; a wrong one throws.
  const unlocked = await unlockWithPassword(ring.record, pw);
  assert.deepEqual(unlocked.vaultKey, ring.vaultKey);
  assert.equal(unlocked.auth, ring.auth);
  await assert.rejects(unlockWithPassword(ring.record, pw + "x"), "a wrong master password can't open the vault key");

  // The recovery key opens the same vault key and recovers the current unlock proof.
  const recovered = await unlockWithRecovery(ring.record, ring.recoveryKey);
  assert.deepEqual(recovered.vaultKey, ring.vaultKey);
  assert.equal(recovered.auth, ring.auth);
  await assert.rejects(unlockWithRecovery(ring.record, formatRecoveryKey(randomBytes(20))), "another recovery key fails");

  // A new master password keeps the vault key and the recovery key; the old password stops working.
  const next = "a different long phrase 2026";
  const changed = await changeMasterPassword(ring.vaultKey, next, MIN_ITERATIONS);
  const record2 = { ...ring.record, ...changed.part };
  assert.notEqual(changed.auth, ring.auth, "a new password gives a new unlock proof");
  assert.deepEqual((await unlockWithPassword(record2, next)).vaultKey, ring.vaultKey);
  await assert.rejects(unlockWithPassword(record2, pw));
  const recovered2 = await unlockWithRecovery(record2, ring.recoveryKey);
  assert.equal(recovered2.auth, changed.auth, "after a change, recovery yields the new proof");

  // Entries round-trip; a changed byte or another key fails.
  const entry = { password: "hunter2", notes: "ünïcödé ✓", passwordHistory: [{ password: "old", changedAt: "2026-01-01" }] };
  const sealed = await sealEntry(ring.vaultKey, entry);
  assert.deepEqual(await openEntry(ring.vaultKey, sealed), entry);
  assert.ok(readSealedEntry(sealed), "the server accepts a sealed entry");
  assert.equal(readSealedEntry({ ciphertext: sealed.ciphertext, iv: "short" }), null);
  await assert.rejects(openEntry(randomBytes(32), sealed));
  const tampered = fromB64(sealed.ciphertext); tampered[0] ^= 1;
  await assert.rejects(openEntry(ring.vaultKey, { ciphertext: toB64(tampered), iv: sealed.iv }));

  // A passkey's PRF output seals the vault key and proof for that device.
  const prf = randomBytes(32);
  const onDevice = await seal(await passkeyKek(prf), new TextEncoder().encode(JSON.stringify({ vk: toB64(ring.vaultKey), auth: ring.auth })));
  const back = JSON.parse(new TextDecoder().decode(await open(await passkeyKek(prf), onDevice)));
  assert.equal(back.auth, ring.auth);

  // Master-password rules.
  assert.equal(masterPasswordProblem("short one"), "Use at least 14 characters.");
  assert.match(masterPasswordProblem("passwordpassword")!, /common/);
  assert.match(masterPasswordProblem("Password12345678")!, /common/);
  assert.match(masterPasswordProblem("aaaaaaaaaaaaaaaa")!, /different|repeating/);
  assert.match(masterPasswordProblem("shivadevisetty2026", ["Shiva", "Devisetty"])!, /common words or your own name/);
  assert.equal(masterPasswordProblem(pw), null);
  assert.equal(masterPasswordProblem("correct horse battery staple"), null);

  console.log("vault crypto: all checks passed");
}

main().catch((e) => { console.error(e); process.exit(1); });
