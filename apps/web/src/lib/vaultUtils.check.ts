// Verification script for Native Vault Security Utilities
// Tests password generation, passphrase generation, entropy calculation, PBKDF2/AES-256-GCM backup encryption/decryption,
// and encrypted backup file import and conflict resolution (merge vs overwrite).
// Run via: npm run check:vault

import assert from "node:assert/strict";
import {
  calculateEntropy,
  generatePassword,
  generatePassphrase,
  bytesToHex,
  hexToBytes,
  encryptVaultBackup,
  decryptVaultBackup,
  readAndDecryptVaultBackup,
  resolveVaultImportConflicts,
  sha1Hex,
  checkPasswordBreach,
  PASSPHRASE_WORDS,
  type DecryptedVaultItem,
} from "./vaultUtils";

async function runChecks() {
  // 1. Character set and password generator checks
  const defaultPw = generatePassword();
  assert.equal(defaultPw.value.length, 20);
  assert.ok(/[a-z]/.test(defaultPw.value), "Should contain lowercase letters");
  assert.ok(/[A-Z]/.test(defaultPw.value), "Should contain uppercase letters");
  assert.ok(/[0-9]/.test(defaultPw.value), "Should contain numbers");
  assert.ok(/[^a-zA-Z0-9]/.test(defaultPw.value), "Should contain symbols");
  assert.ok(defaultPw.entropy >= 60, "20-char full charset should have high entropy");
  assert.ok(["Strong", "Very Strong"].includes(defaultPw.strength));

  const customLengthPw = generatePassword({ length: 32 });
  assert.equal(customLengthPw.value.length, 32);
  assert.equal(customLengthPw.strength, "Very Strong");

  const digitsOnly = generatePassword({
    length: 12,
    uppercase: false,
    lowercase: false,
    symbols: false,
    numbers: true,
  });
  assert.equal(digitsOnly.value.length, 12);
  assert.match(digitsOnly.value, /^[0-9]+$/);

  const noAmbiguous = generatePassword({
    length: 50,
    avoidAmbiguous: true,
  });
  assert.ok(!/[IOl01]/.test(noAmbiguous.value), "Should not contain ambiguous chars (I, O, l, 0, 1)");

  // 2. Passphrase generator checks
  const passphrase = generatePassphrase({ wordCount: 4, separator: "-", capitalize: true, includeNumber: true });
  const parts = passphrase.value.split("-");
  assert.equal(parts.length, 5, "4 words + 1 numeric suffix = 5 parts");
  const words = parts.slice(0, 4);
  const numberSuffix = parts[4];
  assert.match(numberSuffix, /^[0-9]+$/);
  for (const w of words) {
    const lower = w.toLowerCase();
    assert.ok(PASSPHRASE_WORDS.includes(lower), `Word ${w} must be in curated list`);
    assert.equal(w[0], w[0].toUpperCase(), "Word should be capitalized");
  }
  assert.ok(passphrase.entropy >= 35, "Passphrase entropy should be moderate or higher");

  const uncapitalizedPassphrase = generatePassphrase({ wordCount: 3, separator: ".", capitalize: false, includeNumber: false });
  const dotParts = uncapitalizedPassphrase.value.split(".");
  assert.equal(dotParts.length, 3);
  for (const w of dotParts) {
    assert.equal(w, w.toLowerCase());
  }

  // 3. Entropy calculation checks
  assert.equal(calculateEntropy("").entropy, 0);
  assert.equal(calculateEntropy("").strength, "Weak");
  assert.equal(calculateEntropy("12345").strength, "Weak");
  assert.equal(calculateEntropy("CorrectHorseBatteryStaple2026!").strength, "Very Strong");

  // 4. Hex / Bytes converter checks
  const rawBytes = new Uint8Array([0x00, 0x12, 0xab, 0xef, 0xff]);
  const hex = bytesToHex(rawBytes);
  assert.equal(hex, "0012abefff");
  const reconstructedBytes = hexToBytes(hex);
  assert.deepEqual(Array.from(reconstructedBytes), [0x00, 0x12, 0xab, 0xef, 0xff]);

  // 5. Encrypted Vault Backup roundtrip checks
  const sampleItems = [
    {
      id: "vault_item_1",
      title: "GitHub Personal Access Token",
      username: "octocat",
      category: "Logins",
      favorite: true,
      password: "ghp_superSecretToken123456789",
      notes: "Main deployment token",
    },
    {
      id: "vault_item_2",
      title: "Cloud Database Master",
      username: "postgres",
      category: "Server",
      favorite: false,
      password: "PostgresSecurePassword987!",
      notes: "Production cluster",
    },
  ];

  const backupPassphrase = "correct-horse-battery-staple-99";
  const encryptedBackup = await encryptVaultBackup(sampleItems, backupPassphrase);

  assert.equal(encryptedBackup.version, 1);
  assert.equal(encryptedBackup.format, "maya-vault-backup");
  assert.equal(encryptedBackup.itemCount, 2);
  assert.equal(encryptedBackup.kdf.algorithm, "PBKDF2");
  assert.equal(encryptedBackup.kdf.iterations, 100000);
  assert.equal(encryptedBackup.kdf.hash, "SHA-256");
  assert.equal(encryptedBackup.cipher.algorithm, "AES-256-GCM");
  assert.equal(encryptedBackup.kdf.salt.length, 32); // 16 bytes hex = 32 chars
  assert.equal(encryptedBackup.cipher.iv.length, 24); // 12 bytes hex = 24 chars
  assert.equal(encryptedBackup.cipher.authTag.length, 32); // 16 bytes hex = 32 chars
  assert.ok(encryptedBackup.cipher.ciphertext.length > 0);

  // Decrypt with correct passphrase
  const decrypted = await decryptVaultBackup<typeof sampleItems>(encryptedBackup, backupPassphrase);
  assert.equal(decrypted.success, true);
  assert.equal(decrypted.itemCount, 2);
  assert.deepEqual(decrypted.data, sampleItems);

  // Decrypt with incorrect passphrase
  const failedDecrypt = await decryptVaultBackup(encryptedBackup, "wrong-passphrase-attempt");
  assert.equal(failedDecrypt.success, false);
  assert.ok(failedDecrypt.error?.includes("Incorrect passphrase"));

  // Decrypt with tampered authTag
  const tamperedTagBackup = {
    ...encryptedBackup,
    cipher: {
      ...encryptedBackup.cipher,
      authTag: "00".repeat(16),
    },
  };
  const tamperedResult = await decryptVaultBackup(tamperedTagBackup, backupPassphrase);
  assert.equal(tamperedResult.success, false);

  // Decrypt invalid format
  // @ts-expect-error testing invalid payload format
  const invalidFormat = await decryptVaultBackup({ format: "unknown" }, backupPassphrase);
  assert.equal(invalidFormat.success, false);
  assert.equal(invalidFormat.error, "Invalid vault backup format.");

  // 6. Encrypted Backup File Reading & Decryption Handler checks
  const jsonString = JSON.stringify(encryptedBackup, null, 2);
  const readSuccess = await readAndDecryptVaultBackup(jsonString, backupPassphrase);
  assert.equal(readSuccess.success, true);
  assert.equal(readSuccess.itemCount, 2);
  assert.equal(readSuccess.items?.[0].title, "GitHub Personal Access Token");
  assert.equal(readSuccess.items?.[0].username, "octocat");
  assert.equal(readSuccess.items?.[1].title, "Cloud Database Master");

  // Mock File-like object with .text() method
  const mockFile = { text: async () => jsonString };
  const fileReadSuccess = await readAndDecryptVaultBackup(mockFile, backupPassphrase);
  assert.equal(fileReadSuccess.success, true);
  assert.equal(fileReadSuccess.itemCount, 2);

  // Rejection checks
  const emptyRead = await readAndDecryptVaultBackup("", backupPassphrase);
  assert.equal(emptyRead.success, false);
  assert.equal(emptyRead.error, "Backup file is empty.");

  const badJsonRead = await readAndDecryptVaultBackup("not a valid json {", backupPassphrase);
  assert.equal(badJsonRead.success, false);
  assert.equal(badJsonRead.error, "Invalid JSON file format.");

  const wrongPassRead = await readAndDecryptVaultBackup(jsonString, "incorrect-passphrase");
  assert.equal(wrongPassRead.success, false);

  const corruptedJson = JSON.stringify({ ...encryptedBackup, format: "corrupted-format" });
  const corruptedFormatRead = await readAndDecryptVaultBackup(corruptedJson, backupPassphrase);
  assert.equal(corruptedFormatRead.success, false);
  assert.equal(corruptedFormatRead.error, "Unrecognized or corrupted vault backup structure.");

  // 7. Duplicate Detection & Conflict Strategy checks (Merge vs Overwrite)
  const existingVaultItems = [
    { title: "GitHub Personal Access Token", username: "octocat" },
    { title: "Amazon AWS Console", username: "admin@company.com" },
  ];

  const incomingDecryptedItems: DecryptedVaultItem[] = [
    {
      title: "GitHub Personal Access Token",
      username: "octocat",
      password: "NEW_OVERWRITTEN_TOKEN_2026",
      category: "Logins",
    },
    {
      title: "Google Cloud Platform",
      username: "gcp-dev@company.com",
      password: "GcpSecurePassword2026!",
      category: "Cloud",
    },
    {
      title: "Stripe Dashboard",
      username: "billing@company.com",
      password: "StripeSecurePassword2026!",
      category: "Finance",
    },
  ];

  // Test Strategy: "merge" (Skip Existing)
  const mergeResult = resolveVaultImportConflicts(
    incomingDecryptedItems,
    existingVaultItems,
    "merge"
  );
  assert.equal(mergeResult.totalCount, 3);
  assert.equal(mergeResult.duplicatesCount, 1, "Should identify GitHub as duplicate");
  assert.equal(mergeResult.newCount, 2, "Should identify GCP and Stripe as new");
  assert.equal(mergeResult.itemsToImport.length, 2, "Merge strategy should only import non-duplicates");
  assert.equal(mergeResult.itemsToImport[0].title, "Google Cloud Platform");
  assert.equal(mergeResult.itemsToImport[1].title, "Stripe Dashboard");

  // Test Strategy: "overwrite" (Overwrite Existing)
  const overwriteResult = resolveVaultImportConflicts(
    incomingDecryptedItems,
    existingVaultItems,
    "overwrite"
  );
  assert.equal(overwriteResult.totalCount, 3);
  assert.equal(overwriteResult.duplicatesCount, 1);
  assert.equal(overwriteResult.newCount, 2);
  assert.equal(overwriteResult.itemsToImport.length, 3, "Overwrite strategy should import all 3 items");
  assert.equal(overwriteResult.itemsToImport[0].password, "NEW_OVERWRITTEN_TOKEN_2026");

  // Test Case-insensitivity & trimming in duplicate detection
  const caseInsensitiveItems: DecryptedVaultItem[] = [
    { title: "  github personal access token  ", username: "OCTOCAT" },
  ];
  const caseResult = resolveVaultImportConflicts(caseInsensitiveItems, existingVaultItems, "merge");
  assert.equal(caseResult.duplicatesCount, 1);
  assert.equal(caseResult.itemsToImport.length, 0);

  // 8. K-Anonymity SHA-1 and Breach Audit checks
  const sha1Result = await sha1Hex("password");
  assert.equal(sha1Result, "5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8");
  const emptySha1 = await sha1Hex("");
  assert.equal(emptySha1, "DA39A3EE5E6B4B0D3255BFEF95601890AFD80709");

  // Empty password returns clean result without network call
  const emptyBreach = await checkPasswordBreach("");
  assert.equal(emptyBreach.breached, false);
  assert.equal(emptyBreach.count, 0);

  console.log("✓ Native vault utilities checks passed (100% assertions satisfied)");
}

runChecks().catch((err) => {
  console.error("Vault check failed:", err);
  process.exit(1);
});
