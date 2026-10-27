import assert from "node:assert/strict";
import { encryptPayload, decryptPayload } from "./fieldCrypto";

async function testVaultCrypto() {
  const secretPayload = {
    password: "SuperSecretPassword123!",
    notes: "Banking pin 9988",
    uri: "https://mybank.com",
    extraFields: { securityQuestion: "Blue" },
  };

  const plainText = JSON.stringify(secretPayload);
  const encrypted = encryptPayload(plainText);

  assert.ok(encrypted.ciphertext, "Ciphertext must be present");
  assert.ok(encrypted.iv, "IV must be present");
  assert.ok(encrypted.tag, "Auth tag must be present");
  assert.notEqual(encrypted.ciphertext, plainText, "Ciphertext must not match plaintext");

  const decryptedText = decryptPayload({
    ciphertext: encrypted.ciphertext,
    iv: encrypted.iv,
    tag: encrypted.tag,
    keyVersion: 1,
  });

  const parsed = JSON.parse(decryptedText);
  assert.equal(parsed.password, secretPayload.password, "Decrypted password must match");
  assert.equal(parsed.notes, secretPayload.notes, "Decrypted notes must match");
  assert.equal(parsed.uri, secretPayload.uri, "Decrypted URI must match");

  console.log("vaultActions.check.ts: All encryption & decryption assertions passed successfully!");
}

testVaultCrypto().catch((err) => {
  console.error("vaultActions check failed:", err);
  process.exit(1);
});

