// The biometric wrap: only the authenticator's PRF output opens the master password. Run with npm run check:webauthn
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { clearBiometric, hasBiometricRegistered, wrapKeyFrom } from "./webauthnVault";

Object.defineProperty(globalThis, "window", { value: { crypto: webcrypto }, configurable: true });

// A browser's localStorage, for the storage checks below.
const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) },
  configurable: true,
});

// Older passkey unlocks kept the master password in this browser (the removed lib/vault/webauthn.ts, under
// "smc_vault_bio_vault_pw", and before it "smc_vault_bio_wrapped"). They must never count as a registration, and
// reading the registration throws them away.
function checkLegacyStorage() {
  store.clear();
  store.set("smc_vault_bio_cred", "old-credential");
  store.set("smc_vault_bio_vault_pw", "{\"iv\":\"x\",\"data\":\"y\"}");
  store.set("smc_vault_bio_wrapped", "z");
  assert.equal(hasBiometricRegistered(), false, "an old unlock isn't a registration");
  assert.equal(store.has("smc_vault_bio_vault_pw"), false, "the old wrapped master password is deleted");
  assert.equal(store.has("smc_vault_bio_wrapped"), false, "the older wrapped secret is deleted");

  store.set("smc_vault_bio_key", "{\"sealed\":true}");
  assert.equal(hasBiometricRegistered(), true, "a current registration (credential + sealed vault key) counts");

  store.set("smc_vault_bio_vault_pw", "left over");
  clearBiometric();
  assert.deepEqual([...store.keys()], [], "turning passkey unlock off leaves nothing behind");
}

async function wrap(prf: BufferSource, text: string) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const data = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, await wrapKeyFrom(prf), new TextEncoder().encode(text));
  return { iv, data };
}

async function runCheck() {
  const password = "correct-horse-battery-staple-2026!";
  const prf = webcrypto.getRandomValues(new Uint8Array(32));
  const { iv, data } = await wrap(prf, password);

  const opened = await webcrypto.subtle.decrypt({ name: "AES-GCM", iv }, await wrapKeyFrom(prf), data);
  assert.equal(new TextDecoder().decode(opened), password, "the same PRF output opens it");

  const otherPrf = webcrypto.getRandomValues(new Uint8Array(32));
  await assert.rejects(
    async () => webcrypto.subtle.decrypt({ name: "AES-GCM", iv }, await wrapKeyFrom(otherPrf), data),
    "another PRF output must not open it"
  );

  checkLegacyStorage();
  console.log("webauthn: ok");
}

runCheck().catch((err) => {
  console.error("WebAuthn check failed:", err);
  process.exit(1);
});
