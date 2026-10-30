// The biometric wrap: only the authenticator's PRF output opens the master password. Run with npm run check:webauthn
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { wrapKeyFrom } from "./webauthnVault";

Object.defineProperty(globalThis, "window", { value: { crypto: webcrypto }, configurable: true });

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

  console.log("webauthn: ok");
}

runCheck().catch((err) => {
  console.error("WebAuthn check failed:", err);
  process.exit(1);
});
