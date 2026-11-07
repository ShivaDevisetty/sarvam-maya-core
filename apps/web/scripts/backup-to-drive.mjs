// Uploads an encrypted database dump to the admin's own Google Drive (sarvam-maya-core/Backups) and keeps the newest
// KEEP (default 14). Run by .github/workflows/backup.yml: node apps/web/scripts/backup-to-drive.mjs <file>
// It uses the Drive connection the admin made in Settings > Data & Storage (ADR 0011): DRIVE_CONFIG_ENC is the admin's
// storage_connections.configEnc, opened with FIELD_ENCRYPTION_KEY, plus GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.
// Standalone on purpose (runs without Next.js); the format matches src/lib/fieldCrypto.ts and src/lib/storage/googleDrive.ts.
import { createDecipheriv, createHash } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";
import { pathToFileURL } from "node:url";

const API = "https://www.googleapis.com/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";

// The key exactly as lib/fieldCrypto.ts makes it: 32 bytes of base64, or else a SHA-256 of the text.
export function fieldKey(raw) {
  const bytes = Buffer.from(raw, "base64");
  return bytes.length === 32 ? bytes : createHash("sha256").update(raw).digest();
}

// decryptField() from lib/fieldCrypto.ts: "v1:" + base64 iv : tag : data, AES-256-GCM. While the key is being changed,
// a value still sealed with the old one opens with FIELD_ENCRYPTION_KEY_PREVIOUS, as in the app.
export function openDriveConfig(stored, rawKey, previousRawKey) {
  if (!stored?.startsWith("v1:")) throw new Error("The admin's Drive connection isn't in the expected format");
  const [iv, tag, data] = stored.slice(3).split(":").map((p) => Buffer.from(p, "base64"));
  const open = (raw) => {
    const decipher = createDecipheriv("aes-256-gcm", fieldKey(raw), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  };
  let text;
  try { text = open(rawKey); } catch (e) { if (!previousRawKey) throw e; text = open(previousRawKey); }
  const config = JSON.parse(text);
  if (!config.refreshToken || !config.rootId) throw new Error("The admin's Drive connection is incomplete; reconnect Drive in Settings");
  return config;
}

async function main() {
  const fail = (message) => { console.error(`::error::${message}`); process.exit(1); };
  const need = (k) => process.env[k]?.trim() || fail(`Missing ${k}`);
  const mask = (value) => console.log(`::add-mask::${value}`); // GitHub hides the value in every later log line

  const file = process.argv[2] || fail("Usage: backup-to-drive.mjs <file>");
  let config;
  try { config = openDriveConfig(need("DRIVE_CONFIG_ENC"), need("FIELD_ENCRYPTION_KEY"), process.env.FIELD_ENCRYPTION_KEY_PREVIOUS?.trim()); }
  catch (e) { fail(`Couldn't open the admin's Drive connection with FIELD_ENCRYPTION_KEY (is it the same value as Vercel's?): ${e.message}`); }
  mask(config.refreshToken);

  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: need("GOOGLE_CLIENT_ID"), client_secret: need("GOOGLE_CLIENT_SECRET"), grant_type: "refresh_token", refresh_token: config.refreshToken }),
  }).then((r) => r.json());
  if (!token.access_token) fail(`Google sign-in failed: ${token.error_description ?? token.error ?? "no token"}. Reconnect Drive in Settings > Data & Storage.`);
  mask(token.access_token);
  const drive = async (url, init = {}) => {
    const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token.access_token}` } });
    if (!res.ok) fail(`Google Drive ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res;
  };
  const list = async (q, extra = {}) => (await (await drive(`${API}/files?${new URLSearchParams({ q, fields: "files(id,name)", pageSize: "100", ...extra })}`)).json()).files;

  // The Backups folder inside the app's folder in the admin's Drive, made on the first run.
  let folder = (await list(`'${config.rootId}' in parents and name = 'Backups' and mimeType = '${FOLDER}' and trashed = false`))[0]?.id;
  if (!folder) {
    folder = (await (await drive(`${API}/files?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Backups", mimeType: FOLDER, parents: [config.rootId] }) })).json()).id;
  }

  // One resumable session, the file streamed in one PUT, so it never sits in memory whole.
  const size = statSync(file).size;
  const name = `sarvix-db-${new Date().toISOString().slice(0, 10)}.dump.gpg`;
  const session = await drive("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "application/octet-stream", "X-Upload-Content-Length": String(size) },
    body: JSON.stringify({ name, parents: [folder] }),
  });
  await drive(session.headers.get("location"), {
    method: "PUT", headers: { "Content-Length": String(size) }, body: Readable.toWeb(createReadStream(file)), duplex: "half",
  });
  console.log(`Uploaded ${name} (${(size / 1048576).toFixed(1)} MB) to sarvam-maya-core/Backups in the admin's Google Drive.`);

  const keep = Number(process.env.KEEP || 14);
  for (const old of (await list(`'${folder}' in parents and trashed = false`, { orderBy: "createdTime desc" })).slice(keep)) {
    await drive(`${API}/files/${old.id}`, { method: "DELETE" });
    console.log(`Removed the older ${old.name}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
