import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "crypto";

// AES-256-GCM for locked fields (bank accounts, routing numbers, sensitive financial data).
// The key lives only in .env (FIELD_ENCRYPTION_KEY, 32 random bytes, base64). Lose the key and those values are gone.
// The same values are sealed by apps/web/scripts/reencrypt-fields.mjs and opened by backup-to-drive.mjs; keep them in step.
const PREFIX = "v1:";

// One key setting as the 32-byte AES key: 32 bytes of base64 as they are; any other text (or nothing, falling back to
// NEXTAUTH_SECRET or the public default) through SHA-256. Unchanged since the start, so stored values stay readable.
function keyFrom(raw: string | undefined) {
  const bytes = raw ? Buffer.from(raw, "base64") : null;
  if (bytes?.length === 32) return bytes;
  return createHash("sha256").update(raw || process.env.NEXTAUTH_SECRET || "sarvam-maya-core-vault-salt").digest();
}
const key = () => keyFrom(process.env.FIELD_ENCRYPTION_KEY);

// While the key is being changed (docs/deploy.md, "Change the encryption key"), values still sealed with the old one
// open with FIELD_ENCRYPTION_KEY_PREVIOUS; everything new is sealed with FIELD_ENCRYPTION_KEY.
function withAnyKey<T>(open: (k: Buffer) => T): T {
  const previous = process.env.FIELD_ENCRYPTION_KEY_PREVIOUS;
  try {
    return open(key());
  } catch (e) {
    if (!previous) throw e;
    return open(keyFrom(previous));
  }
}

// How the key above is made, without changing it: "ok" for 32 bytes of base64, "derived" for other text (hashed),
// "missing" when it would fall back to NEXTAUTH_SECRET or the public default.
export function fieldKeyStatus(raw = process.env.FIELD_ENCRYPTION_KEY): "ok" | "derived" | "missing" {
  if (!raw) return "missing";
  return Buffer.from(raw, "base64").length === 32 ? "ok" : "derived";
}

// Production (Vercel) needs a real key, 32 random bytes of base64; elsewhere (CI, a laptop) a derived one will do.
// Drive connect refuses a key that isn't acceptable, and /api/cron/health fails on it.
export const fieldKeyAcceptable = (status = fieldKeyStatus(), production = process.env.VERCEL_ENV === "production") =>
  status === "ok" || (!production && status === "derived");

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
  return withAnyKey((k) => {
    const decipher = createDecipheriv("aes-256-gcm", k, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  });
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
  return withAnyKey((k) => {
    const decipher = createDecipheriv("aes-256-gcm", k, Buffer.from(payload.iv, "hex"));
    decipher.setAuthTag(Buffer.from(payload.tag, "hex"));
    return decipher.update(payload.ciphertext, "hex", "utf8") + decipher.final("utf8");
  });
}

// HMAC-SHA256 blind index for searchable encrypted fields (e.g. merchant names, IDs)
export function generateBlindIndex(value: string, customSalt?: string): string {
  const salt = customSalt || process.env.BLIND_INDEX_SALT || process.env.NEXTAUTH_SECRET || "smc-blind-index-default-salt";
  return createHmac("sha256", salt)
    .update(value.trim().toLowerCase())
    .digest("hex");
}
