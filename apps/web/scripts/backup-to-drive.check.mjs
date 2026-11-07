// npm run check:backup: the backup script opens the Drive connection exactly as lib/fieldCrypto.ts sealed it.
import assert from "node:assert/strict";
import { createCipheriv, randomBytes } from "node:crypto";
import { fieldKey, openDriveConfig } from "./backup-to-drive.mjs";

// encryptField() from lib/fieldCrypto.ts, with the same key rules.
const seal = (plain, rawKey) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", fieldKey(rawKey), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return "v1:" + [iv, cipher.getAuthTag(), data].map((p) => p.toString("base64")).join(":");
};
const config = { refreshToken: "1//refresh", email: "admin@example.com", rootId: "root123", folders: { Files: "f", Banking: "b" } };

const proper = randomBytes(32).toString("base64");
assert.deepEqual(openDriveConfig(seal(JSON.stringify(config), proper), proper), config, "a proper 32-byte key opens it");
assert.equal(fieldKey(proper).length, 32);
assert.deepEqual(openDriveConfig(seal(JSON.stringify(config), "not-base64-32"), "not-base64-32"), config, "the app's fallback key (SHA-256 of the text) opens it too");
assert.throws(() => openDriveConfig(seal(JSON.stringify(config), proper), randomBytes(32).toString("base64")), "a different key is refused");
assert.throws(() => openDriveConfig("plain-text", proper), /expected format/, "a value that isn't sealed is refused");
const fresh = randomBytes(32).toString("base64");
assert.deepEqual(openDriveConfig(seal(JSON.stringify(config), proper), fresh, proper), config, "during a key change, the previous key still opens it");
assert.deepEqual(openDriveConfig(seal(JSON.stringify(config), fresh), fresh, proper), config, "and the new key opens what's already re-sealed");
assert.throws(() => openDriveConfig(seal(JSON.stringify(config), randomBytes(32).toString("base64")), fresh, proper), "a third key is still refused");
assert.throws(() => openDriveConfig(seal(JSON.stringify({ rootId: "r" }), proper), proper), /incomplete/, "a connection without a refresh token is refused");

console.log("backup checks passed");
