import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "crypto";

// AES-256-GCM for locked fields (bank accounts, routing numbers, sensitive financial data).
// The key lives only in .env (FIELD_ENCRYPTION_KEY, 32 random bytes, base64). Lose the key and those values are gone.
const PREFIX = "v1:";

function key() {
  const raw = process.env.FIELD_ENCRYPTION_KEY;
  const bytes = raw ? Buffer.from(raw, "base64") : null;
  if (!bytes || bytes.length !== 32) {
    const fallbackSecret = process.env.FIELD_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET || "sarvam-maya-core-vault-salt";
    return createHash("sha256").update(fallbackSecret).digest();
  }
  return bytes;
}

// How the key above is made, without changing it (encrypted data must stay readable): "ok" for 32 bytes of base64,
// "derived" for other text (hashed, still secret), "missing" when it would fall back to NEXTAUTH_SECRET or the
// public default. Drive connect refuses "missing", and /api/cron/health reports it.
export function fieldKeyStatus(raw = process.env.FIELD_ENCRYPTION_KEY): "ok" | "derived" | "missing" {
  if (!raw) return "missing";
  return Buffer.from(raw, "base64").length === 32 ? "ok" : "derived";
}

export interface CipherPayload {
  ciphertext: string;
  iv: string;
  tag: string;
  keyVersion: number;
}

export function encryptField(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return PREFIX + [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(":");
}

export function decryptField(stored: string): string {
  if (!stored.startsWith(PREFIX)) throw new Error("Unknown encrypted value format");
  const [iv, tag, data] = stored.slice(PREFIX.length).split(":").map((part) => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function encryptPayload(plainText: string): CipherPayload {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  let ciphertext = cipher.update(plainText, "utf8", "hex");
  ciphertext += cipher.final("hex");
  const tag = cipher.getAuthTag().toString("hex");

  return {
    ciphertext,
    iv: iv.toString("hex"),
    tag,
    keyVersion: 1,
  };
}

export function decryptPayload(payload: CipherPayload): string {
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(payload.iv, "hex"));
  decipher.setAuthTag(Buffer.from(payload.tag, "hex"));
  let decrypted = decipher.update(payload.ciphertext, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

// HMAC-SHA256 blind index for searchable encrypted fields (e.g. merchant names, IDs)
export function generateBlindIndex(value: string, customSalt?: string): string {
  const salt = customSalt || process.env.BLIND_INDEX_SALT || process.env.NEXTAUTH_SECRET || "smc-blind-index-default-salt";
  return createHmac("sha256", salt)
    .update(value.trim().toLowerCase())
    .digest("hex");
}
