import { decryptField, encryptField } from "@/lib/fieldCrypto";
import { prisma } from "@/lib/prisma";

// Google Drive through its REST API (no SDK). Every account connects its own Drive (ADR 0011): the admin in Settings
// > Data & Storage, a member on /account or in the phone app. The refresh token and folder ids are kept encrypted in
// storage_connections, one row per account, and a file's bytes always live in its owner's Drive. The drive.file scope
// lets the app see only the files and folders it created itself. Needs GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
const SCOPE = "https://www.googleapis.com/auth/drive.file";
const ROOT_FOLDER = "sarvam-maya-core";
export const FOLDERS = ["Files", "Banking"] as const; // Net Worth documents are kept apart from everything else
export type DriveFolder = (typeof FOLDERS)[number];
export type DriveConfig = { refreshToken: string; email: string | null; rootId: string; folders: Record<DriveFolder, string> };
export type DriveFile = { id: string; name: string; size?: string; mimeType: string; parents?: string[]; appProperties?: Record<string, string> };

export class DriveError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const driveConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

// The account's own Drive connection, or null when it hasn't connected one.
export async function readDriveConfig(userId: string): Promise<DriveConfig | null> {
  const s = await prisma.storageConnection.findUnique({ where: { userId }, select: { configEnc: true } });
  return s ? (JSON.parse(decryptField(s.configEnc)) as DriveConfig) : null;
}

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", ...params }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new DriveError(res.status, `Google sign-in failed: ${body.error_description ?? body.error ?? res.status}`);
  return body as { access_token: string; expires_in: number; refresh_token?: string };
}

// Access tokens last an hour; kept per server instance, one per connected account (keyed by its refresh token).
const cache = globalThis as { __driveTokens?: Map<string, { value: string; expires: number }> };
const tokens = (cache.__driveTokens ??= new Map());
async function accessToken(c: DriveConfig) {
  const t = tokens.get(c.refreshToken);
  if (t && t.expires > Date.now() + 60_000) return t.value;
  const fresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: c.refreshToken });
  tokens.set(c.refreshToken, { value: fresh.access_token, expires: Date.now() + fresh.expires_in * 1000 });
  return fresh.access_token;
}

async function call(c: DriveConfig, url: string, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${await accessToken(c)}` } });
  if (!res.ok) throw new DriveError(res.status, `Google Drive ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  return res;
}

// ---- connecting (Settings > Data & Storage, /account, the phone app) ----
// Must match an "Authorized redirect URI" of the OAuth client exactly: NEXTAUTH_URL + /api/storage/drive/callback.
export const STATE_COOKIE = "drive_oauth_state"; // the signed OAuth state between /connect and /callback (oauthState.ts)
export const driveRedirectUri = (requestUrl: string) => `${(process.env.NEXTAUTH_URL || new URL(requestUrl).origin).replace(/\/$/, "")}/api/storage/drive/callback`;

export const authUrl = (redirectUri: string, state: string) =>
  `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", redirect_uri: redirectUri, response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent", state })}`;

async function makeFolder(c: DriveConfig, name: string, parent: string | null) {
  const res = await call(c, `${API}/files?fields=id`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", ...(parent ? { parents: [parent] } : {}) }),
  });
  return ((await res.json()) as { id: string }).id;
}

// Files of this account whose bytes are in its Drive (the Trash included: they are still there).
const driveFileCount = (userId: string) => prisma.fileRecord.count({ where: { userId, provider: "GOOGLE_DRIVE" } });

// After Google sends the account back: keep the refresh token, make the app's folders, save the connection as this
// account's. Reconnecting the same Google account keeps its folders, so files already uploaded stay reachable.
export async function connectDrive(code: string, redirectUri: string, userId: string): Promise<DriveConfig> {
  const t = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
  if (!t.refresh_token) throw new DriveError(400, "Google didn't send a refresh token. Remove this app at myaccount.google.com/permissions, then connect again.");
  tokens.set(t.refresh_token, { value: t.access_token, expires: Date.now() + t.expires_in * 1000 });
  const c: DriveConfig = { refreshToken: t.refresh_token, email: null, rootId: "", folders: { Files: "", Banking: "" } };
  c.email = ((await (await call(c, `${API}/about?fields=user(emailAddress)`)).json()) as { user?: { emailAddress?: string } }).user?.emailAddress ?? null;

  const previous = await readDriveConfig(userId);
  if (previous && previous.email !== c.email && (await driveFileCount(userId))) {
    throw new DriveError(409, `Your files are stored in ${previous.email ?? "another account"}'s Drive. Connect that account again.`);
  }
  const same = previous?.email === c.email ? previous : null;
  c.rootId = same?.rootId || (await makeFolder(c, ROOT_FOLDER, null));
  for (const f of FOLDERS) c.folders[f] = same?.folders[f] || (await makeFolder(c, f, c.rootId));
  const data = { configEnc: encryptField(JSON.stringify(c)), email: c.email, provider: "google_drive" };
  await prisma.storageConnection.upsert({ where: { userId }, create: { userId, ...data }, update: { ...data, connectedAt: new Date() } });
  return c;
}

// Forgets the account's Drive: Google is asked to drop the app's access (best effort), then the connection goes.
// The files stay in that Drive; reconnecting the same Google account makes them reachable again.
export async function disconnectDrive(userId: string) {
  const c = await readDriveConfig(userId);
  if (!c) return false;
  await fetch(`https://oauth2.googleapis.com/revoke?${new URLSearchParams({ token: c.refreshToken })}`, { method: "POST" }).catch(() => undefined);
  tokens.delete(c.refreshToken);
  await prisma.storageConnection.delete({ where: { userId } });
  return true;
}

// What any page or the phone app may know about an account's storage (never the token).
export async function storageStatus(userId: string) {
  const row = await prisma.storageConnection.findUnique({ where: { userId }, select: { email: true, configEnc: true } });
  if (!row) return { connected: false, provider: null, email: undefined } as const;
  const email = row.email ?? (JSON.parse(decryptField(row.configEnc)) as DriveConfig).email ?? undefined; // rows moved from the old app-wide connection
  return { connected: true, provider: "google_drive", email } as const;
}

// ---- files ----
// A resumable upload session: the bytes are PUT to the returned URL, by this server or straight from the browser
// (Vercel functions take at most 4.5 MB per request). `origin` is the page's origin, so Google answers the browser's
// cross-origin PUT. appProperties travel with the file and are checked when the upload is recorded.
export async function startUpload(c: DriveConfig, meta: { name: string; mimeType: string; size: number; folder: DriveFolder; appProperties: Record<string, string> }, origin?: string) {
  const res = await call(c, `${UPLOAD_API}/files?uploadType=resumable&fields=id,name,size,mimeType`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": meta.mimeType, "X-Upload-Content-Length": String(meta.size), ...(origin ? { Origin: origin } : {}) },
    body: JSON.stringify({ name: meta.name, mimeType: meta.mimeType, parents: [c.folders[meta.folder]], appProperties: meta.appProperties }),
  });
  const url = res.headers.get("location");
  if (!url) throw new DriveError(502, "Google Drive didn't start the upload");
  return url;
}

// Whole file from this server (imports, duplicates). Returns the Drive file id.
export async function putDriveFile(c: DriveConfig, meta: { name: string; mimeType: string; folder: DriveFolder; appProperties: Record<string, string> }, data: Buffer) {
  const url = await startUpload(c, { ...meta, size: data.length });
  const res = await fetch(url, { method: "PUT", headers: { "Content-Type": meta.mimeType }, body: new Uint8Array(data) });
  if (!res.ok) throw new DriveError(res.status, `Upload to Google Drive failed (${res.status})`);
  return ((await res.json()) as { id: string }).id;
}

// A copy made by Drive itself (no download), in the given folder. Returns the new file id.
export async function driveCopy(c: DriveConfig, id: string, name: string, folder: DriveFolder) {
  const res = await call(c, `${API}/files/${encodeURIComponent(id)}/copy?fields=id`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, parents: [c.folders[folder]] }),
  });
  return ((await res.json()) as { id: string }).id;
}

// ---- Back up to Drive (the rail's card, /api/storage/backup) ----
// Export everything's zip, without files, saved in the app's own folder and tagged, so the latest one can be found
// again without a database row. The files clean-up (driveFileIds) only looks in Files and Banking, so it never sees these.
const BACKUP_KEY = "sarvixBackup";
export async function putDriveBackup(c: DriveConfig, name: string, data: Buffer) {
  const start = await call(c, `${UPLOAD_API}/files?uploadType=resumable&fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "application/zip", "X-Upload-Content-Length": String(data.length) },
    body: JSON.stringify({ name, mimeType: "application/zip", parents: [c.rootId], appProperties: { [BACKUP_KEY]: "1" } }),
  });
  const url = start.headers.get("location");
  if (!url) throw new DriveError(502, "Google Drive didn't start the upload");
  const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/zip" }, body: new Uint8Array(data) });
  if (!res.ok) throw new DriveError(res.status, `Upload to Google Drive failed (${res.status})`);
}

// The newest backup in this account's Drive, or null when there is none.
export async function latestDriveBackup(c: DriveConfig): Promise<{ at: string; size: number } | null> {
  const q = encodeURIComponent(`'${c.rootId}' in parents and trashed = false and appProperties has { key='${BACKUP_KEY}' and value='1' }`);
  const res = await call(c, `${API}/files?q=${q}&orderBy=${encodeURIComponent("createdTime desc")}&pageSize=1&fields=files(size,createdTime)`);
  const file = ((await res.json()) as { files: { size?: string; createdTime: string }[] }).files[0];
  return file ? { at: file.createdTime, size: Number(file.size ?? 0) } : null;
}

export async function driveMeta(c: DriveConfig, id: string) {
  const res = await call(c, `${API}/files/${encodeURIComponent(id)}?fields=id,name,size,mimeType,parents,appProperties`);
  return (await res.json()) as DriveFile;
}

// The file's bytes as Drive sends them; `range` passes a Range header through (videos seek without a full download).
export const driveDownload = (c: DriveConfig, id: string, range?: string | null) =>
  call(c, `${API}/files/${encodeURIComponent(id)}?alt=media`, { headers: range ? { Range: range } : {} });

export async function driveDelete(c: DriveConfig, id: string) {
  try { await call(c, `${API}/files/${encodeURIComponent(id)}`, { method: "DELETE" }); }
  catch (e) { if (!(e instanceof DriveError && e.status === 404)) throw e; }
}

// Ids of the files in the app's folders created before `before`. The app's Drive access sees only files it made itself.
export async function driveFileIds(c: DriveConfig, before: Date) {
  const inFolders = FOLDERS.map((f) => `'${c.folders[f]}' in parents`).join(" or ");
  const q = encodeURIComponent(`(${inFolders}) and trashed = false and createdTime < '${before.toISOString()}'`);
  const ids: string[] = [];
  let page = "";
  do {
    const res = await call(c, `${API}/files?q=${q}&fields=nextPageToken,files(id)&pageSize=1000${page ? `&pageToken=${page}` : ""}`);
    const body = (await res.json()) as { files: { id: string }[]; nextPageToken?: string };
    ids.push(...body.files.map((f) => f.id));
    page = body.nextPageToken ?? "";
  } while (page);
  return ids;
}
