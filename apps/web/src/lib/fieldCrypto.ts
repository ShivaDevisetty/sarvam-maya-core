import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

// AES-256-GCM for the locked fields (account, routing and loan numbers).
// The key lives only in .env (FIELD_ENCRYPTION_KEY, 32 random bytes, base64). Lose the key and those values are gone.
const PREFIX = "v1:";

function key() {
  const raw = process.env.FIELD_ENCRYPTION_KEY;
  const bytes = raw ? Buffer.from(raw, "base64") : null;
  if (!bytes || bytes.length !== 32) throw new Error("FIELD_ENCRYPTION_KEY is missing or not 32 bytes of base64");
  return bytes;
}

export function encryptField(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return PREFIX + [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(":");
}

export function decryptField(stored: string) {
  if (!stored.startsWith(PREFIX)) throw new Error("Unknown encrypted value format");
  const [iv, tag, data] = stored.slice(PREFIX.length).split(":").map((part) => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
