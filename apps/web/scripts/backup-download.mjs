// Downloads the newest encrypted backup from the admin's Google Drive (sarvam-maya-core/Backups) to <file>, for the
// monthly restore test (.github/workflows/restore-test.yml). Same sign-in as backup-to-drive.mjs: DRIVE_CONFIG_ENC
// opened with FIELD_ENCRYPTION_KEY, plus GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET. It only reads from Drive.
//   node apps/web/scripts/backup-download.mjs <file>
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { openDriveConfig } from "./backup-to-drive.mjs";

const API = "https://www.googleapis.com/drive/v3";
const fail = (message) => { console.error(`::error::${message}`); process.exit(1); };
const need = (k) => process.env[k]?.trim() || fail(`Missing ${k}`);
const mask = (value) => console.log(`::add-mask::${value}`);

const file = process.argv[2] || fail("Usage: backup-download.mjs <file>");
let config;
try { config = openDriveConfig(need("DRIVE_CONFIG_ENC"), need("FIELD_ENCRYPTION_KEY"), process.env.FIELD_ENCRYPTION_KEY_PREVIOUS?.trim()); }
catch (e) { fail(`Couldn't open the admin's Drive connection with FIELD_ENCRYPTION_KEY: ${e.message}`); }
mask(config.refreshToken);

const token = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  body: new URLSearchParams({ client_id: need("GOOGLE_CLIENT_ID"), client_secret: need("GOOGLE_CLIENT_SECRET"), grant_type: "refresh_token", refresh_token: config.refreshToken }),
}).then((r) => r.json());
if (!token.access_token) fail(`Google sign-in failed: ${token.error_description ?? token.error ?? "no token"}. Reconnect Drive in Settings > Data & Storage.`);
mask(token.access_token);
const drive = async (url) => {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token.access_token}` } });
  if (!res.ok) fail(`Google Drive ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
};
const list = async (q, extra = {}) => (await (await drive(`${API}/files?${new URLSearchParams({ q, fields: "files(id,name,createdTime,size)", pageSize: "100", ...extra })}`)).json()).files;

const folder = (await list(`'${config.rootId}' in parents and name = 'Backups' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`))[0]?.id;
if (!folder) fail("There's no Backups folder in the admin's Drive yet: has the daily backup ever run?");
const newest = (await list(`'${folder}' in parents and trashed = false and name contains '.dump.gpg'`, { orderBy: "createdTime desc" }))[0];
if (!newest) fail("The Backups folder is empty.");

const ageDays = (Date.now() - Date.parse(newest.createdTime)) / 86_400_000;
console.log(`Newest backup: ${newest.name}, ${(Number(newest.size) / 1048576).toFixed(1)} MB, made ${ageDays.toFixed(1)} days ago.`);
if (ageDays > 3) console.log(`::warning::The newest backup is ${Math.floor(ageDays)} days old: check the Daily database backup workflow.`);

// Streamed to disk, never whole in memory.
const body = (await drive(`${API}/files/${newest.id}?alt=media`)).body;
await pipeline(Readable.fromWeb(body), createWriteStream(file, { mode: 0o600 }));
console.log(`Downloaded to ${file}.`);
