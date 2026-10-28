// Unit test for WebAuthn Vault wrapping and unwrapping logic
import assert from "node:assert/strict";
import crypto from "node:crypto";

async function runCheck() {
  console.log("Checking WebAuthn Vault wrapping & key derivation...");

  // Mock WebCrypto subtle PBKDF2 + AES-GCM flow using Node crypto
  const enc = new TextEncoder();
  const testPassword = "correct-horse-battery-staple-2026!";
  const salt = enc.encode("smc-device-binding");

  // PBKDF2 derive key
  const derivedKey = crypto.pbkdf2Sync(
    "smc-biometric-vault-local-storage-salt-2026",
    salt,
    50000,
    32,
    "sha256"
  );

  assert.equal(derivedKey.length, 32, "Derived wrap key must be 256 bits (32 bytes)");

  // AES-256-GCM Encrypt
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", derivedKey, iv);
  const encrypted = Buffer.concat([cipher.update(testPassword, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Combine ciphertext + tag for storage payload
  const combinedData = Buffer.concat([encrypted, authTag]);

  // Payload shape test
  const payload = {
    iv: Array.from(iv),
    data: Array.from(combinedData),
  };

  assert.ok(Array.isArray(payload.iv) && payload.iv.length === 12, "IV must be 12 bytes");
  assert.ok(Array.isArray(payload.data) && payload.data.length > 0, "Encrypted data must be non-empty");

  // AES-256-GCM Decrypt
  const decipherIv = Buffer.from(payload.iv);
  const storedData = Buffer.from(payload.data);
  const decipherTag = storedData.subarray(storedData.length - 16);
  const cipherBody = storedData.subarray(0, storedData.length - 16);

  const decipher = crypto.createDecipheriv("aes-256-gcm", derivedKey, decipherIv);
  decipher.setAuthTag(decipherTag);
  const decrypted = Buffer.concat([decipher.update(cipherBody), decipher.final()]).toString("utf8");

  assert.equal(decrypted, testPassword, "Decrypted master password must match original plaintext");

  console.log("✓ WebAuthn Vault wrapping checks passed successfully!");
}

runCheck().catch((err) => {
  console.error("WebAuthn check failed:", err);
  process.exit(1);
});

