import { decryptField, encryptField } from "@/lib/fieldCrypto";
import { prisma } from "@/lib/prisma";

// Google Drive through its REST API (no SDK). One connection for the whole app, made by an admin in Settings >
// Data & Storage; the refresh token and folder ids are kept encrypted in storage_settings. The drive.file scope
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

export async function readDriveConfig(): Promise<DriveConfig | null> {
  const s = await prisma.storageSettings.findUnique({ where: { id: 1 }, select: { driveConfigEnc: true } });
  return s?.driveConfigEnc ? (JSON.parse(decryptField(s.driveConfigEnc)) as DriveConfig) : null;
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

// Access tokens last an hour; kept per server instance.
const cache = globalThis as { __driveToken?: { value: string; expires: number; refreshToken: string } };
async function accessToken(c: DriveConfig) {
  const t = cache.__driveToken;
  if (t && t.refreshToken === c.refreshToken && t.expires > Date.now() + 60_000) return t.value;
  const fresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: c.refreshToken });
  cache.__driveToken = { value: fresh.access_token, expires: Date.now() + fresh.expires_in * 1000, refreshToken: c.refreshToken };
  return fresh.access_token;
}

async function call(c: DriveConfig, url: string, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${await accessToken(c)}` } });
  if (!res.ok) throw new DriveError(res.status, `Google Drive ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  return res;
}

// ---- connecting (Settings > Data & Storage > Google Drive) ----
// Must match an "Authorized redirect URI" of the OAuth client exactly: NEXTAUTH_URL + /api/storage/drive/callback.
export const STATE_COOKIE = "drive_oauth_state"; // the OAuth state between /connect and /callback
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

// After Google sends the admin back: keep the refresh token, make the app's folders, save the connection.
// Reconnecting the same Google account keeps its folders, so files already uploaded stay reachable.
export async function connectDrive(code: string, redirectUri: string): Promise<DriveConfig> {
  const t = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri });
  if (!t.refresh_token) throw new DriveError(400, "Google didn't send a refresh token. Remove this app at myaccount.google.com/permissions, then connect again.");
  cache.__driveToken = { value: t.access_token, expires: Date.now() + t.expires_in * 1000, refreshToken: t.refresh_token };
  const c: DriveConfig = { refreshToken: t.refresh_token, email: null, rootId: "", folders: { Files: "", Banking: "" } };
  c.email = ((await (await call(c, `${API}/about?fields=user(emailAddress)`)).json()) as { user?: { emailAddress?: string } }).user?.emailAddress ?? null;

  const previous = await readDriveConfig();
  if (previous && previous.email !== c.email && (await prisma.fileRecord.count({ where: { provider: "GOOGLE_DRIVE" } }))) {
    throw new DriveError(409, `Files are stored in ${previous.email ?? "another account"}'s Drive. Connect that account again.`);
  }
  const same = previous?.email === c.email ? previous : null;
  c.rootId = same?.rootId || (await makeFolder(c, ROOT_FOLDER, null));
  for (const f of FOLDERS) c.folders[f] = same?.folders[f] || (await makeFolder(c, f, c.rootId));
  const driveConfigEnc = encryptField(JSON.stringify(c));
  await prisma.storageSettings.upsert({ where: { id: 1 }, create: { id: 1, driveConfigEnc }, update: { driveConfigEnc } });
  return c;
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
