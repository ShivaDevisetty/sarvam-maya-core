// CI only (stage-web.yml, on its throwaway database): SQL for a fresh vault holding one entry still sealed on the server
// (format 1), for the move checks in support-smoke.mjs. Sealed as lib/fieldCrypto.ts encryptPayload seals, with this
// job's throwaway key; if the two ever drift apart, the move check finds the entry unreadable and fails.
import { createCipheriv, createHash, randomBytes } from "node:crypto";

const raw = process.env.FIELD_ENCRYPTION_KEY;
const given = raw ? Buffer.from(raw, "base64") : null;
const key = given?.length === 32 ? given : createHash("sha256").update(raw || process.env.NEXTAUTH_SECRET || "sarvam-maya-core-vault-salt").digest();
const iv = randomBytes(12);
const cipher = createCipheriv("aes-256-gcm", key, iv);
const payload = JSON.stringify({ password: "ci-move-secret", notes: "moved in CI", uri: "https://example.com" });
const ciphertext = cipher.update(payload, "utf8", "hex") + cipher.final("hex");

console.log(`DELETE FROM vault_keys; DELETE FROM vault_view_secrets; DELETE FROM vault_items;
INSERT INTO vault_items (id, "userId", title, ciphertext, iv, "authTag", format, category, favorite, "createdAt", "updatedAt")
SELECT 'ci-format1-entry', id, 'Server-sealed', '${ciphertext}', '${iv.toString("hex")}', '${cipher.getAuthTag().toString("hex")}', 1, 'Logins', false, now(), now()
FROM users WHERE email = 'admin@dashboard.local';`);
