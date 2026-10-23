// Uploads an encrypted database dump to the app's Google Drive folder (sarvam-maya-core/Backups) and keeps the
// newest KEEP (default 8). Run by .github/workflows/backup.yml: node app/scripts/backup-to-drive.mjs <file>
// It uses the Drive connection an admin made in Settings > Data & Storage: DRIVE_CONFIG_ENC (the
// storage_settings.driveConfigEnc value) opened with FIELD_ENCRYPTION_KEY, plus GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.
// Standalone on purpose (runs without Next.js); the format matches src/lib/fieldCrypto.ts and src/lib/storage/googleDrive.ts.
import { createDecipheriv } from "node:crypto";
import { readFileSync } from "node:fs";

const API = "https://www.googleapis.com/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const fail = (message) => { console.error(message); process.exit(1); };
const need = (k) => process.env[k]?.trim() || fail(`Missing ${k}`);

const file = process.argv[2] || fail("Usage: backup-to-drive.mjs <file>");
const stored = need("DRIVE_CONFIG_ENC");
if (!stored.startsWith("v1:")) fail("Google Drive isn't connected in the app (Settings > Data & Storage)");
const [iv, tag, data] = stored.slice(3).split(":").map((p) => Buffer.from(p, "base64"));
const decipher = createDecipheriv("aes-256-gcm", Buffer.from(need("FIELD_ENCRYPTION_KEY"), "base64"), iv);
decipher.setAuthTag(tag);
const config = JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8"));

const token = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  body: new URLSearchParams({ client_id: need("GOOGLE_CLIENT_ID"), client_secret: need("GOOGLE_CLIENT_SECRET"), grant_type: "refresh_token", refresh_token: config.refreshToken }),
}).then((r) => r.json());
if (!token.access_token) fail(`Google sign-in failed: ${token.error_description ?? token.error ?? "no token"}`);
const drive = async (url, init = {}) => {
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token.access_token}` } });
  if (!res.ok) fail(`Google Drive ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
};
const list = async (q, extra = {}) => (await (await drive(`${API}/files?${new URLSearchParams({ q, fields: "files(id,name)", pageSize: "100", ...extra })}`)).json()).files;

// The Backups folder inside the app's folder, made on the first run.
let folder = (await list(`'${config.rootId}' in parents and name = 'Backups' and mimeType = '${FOLDER}' and trashed = false`))[0]?.id;
if (!folder) {
  folder = (await (await drive(`${API}/files?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Backups", mimeType: FOLDER, parents: [config.rootId] }) })).json()).id;
}

// One resumable session, one PUT (a dump of this app is small).
const bytes = readFileSync(file);
const name = `database-${new Date().toISOString().slice(0, 10)}.dump.gpg`;
const session = await drive("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "application/octet-stream", "X-Upload-Content-Length": String(bytes.length) },
  body: JSON.stringify({ name, parents: [folder] }),
});
await drive(session.headers.get("location"), { method: "PUT", body: bytes });
console.log(`uploaded ${name} (${bytes.length} bytes)`);

const keep = Number(process.env.KEEP || 8);
for (const old of (await list(`'${folder}' in parents and trashed = false`, { orderBy: "createdTime desc" })).slice(keep)) {
  await drive(`${API}/files/${old.id}`, { method: "DELETE" });
  console.log(`removed ${old.name}`);
}
