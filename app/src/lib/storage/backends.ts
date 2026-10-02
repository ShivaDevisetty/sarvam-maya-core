import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { StorageBackend } from "@prisma/client";
import { decryptField, encryptField } from "@/lib/fieldCrypto";
import { DRIVES, isConnected, type DriveId } from "@/lib/drives";

// Where a file's bytes live. No backend = the default local storage folder (STORAGE_LOCAL_PATH). A "local" backend
// is a folder on one of the drives; gdrive / mega / rclone are rclone remotes, configured per call through
// RCLONE_CONFIG_PD_* environment variables (no rclone.conf on disk) from credentials decrypted in memory.
export const KINDS = ["local", "gdrive", "mega", "rclone"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = { local: "Local drive", gdrive: "Google Drive", mega: "Mega", rclone: "Other (rclone remote)" };
const REMOTE_DIR = "pi-dashboard";
const TIMEOUT_MS = 60_000;

export class DriveOffline extends Error {}
const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files"; // = fileStore.storageRoot

export function localRoot(drive: string | null) {
  if (!drive || drive === "boot") return path.resolve(storageRoot);
  const d = DRIVES.find((x) => x.id === drive);
  if (!d) throw new Error("Unknown drive");
  if (!isConnected(d.id as DriveId)) throw new DriveOffline(`${d.label} is disconnected`);
  return path.join(d.path, "pi-dashboard", "files");
}

// Absolute path for a file on local storage (default folder or a drive backend); null when it would escape the root.
export function localPathOf(rel: string, backend: Pick<StorageBackend, "kind" | "drive"> | null) {
  const root = localRoot(backend?.kind === "local" ? backend.drive : null);
  const absolute = path.resolve(root, rel);
  return absolute.startsWith(root + path.sep) ? absolute : null;
}

// ---- credentials ----
export type RemoteConfig = { token?: string; rootFolderId?: string; user?: string; pass?: string; config?: string };

export function readConfigInput(kind: Kind, body: Record<string, unknown>): RemoteConfig | string {
  const str = (k: string, max = 5000) => (typeof body[k] === "string" ? (body[k] as string).trim().slice(0, max) : "");
  if (kind === "gdrive") {
    const token = str("token");
    try { if (!JSON.parse(token).access_token) throw new Error(); } catch { return "Paste the token JSON that `rclone authorize \"drive\"` prints"; }
    return { token, rootFolderId: str("rootFolderId", 200) || undefined };
  }
  if (kind === "mega") {
    if (!str("user") || !str("pass")) return "Mega needs the account email and password";
    return { user: str("user", 200), pass: str("pass", 200) };
  }
  if (kind === "rclone") {
    const config = str("config", 10_000);
    if (!/^\s*type\s*=\s*\w+/m.test(config)) return "Paste the remote's settings from `rclone config show <name>` (must include a type = line)";
    return { config };
  }
  return {};
}
export const sealConfig = (c: RemoteConfig) => encryptField(JSON.stringify(c));
const openConfig = (b: Pick<StorageBackend, "configEnc">): RemoteConfig => (b.configEnc ? JSON.parse(decryptField(b.configEnc)) : {});

// What the page may see about a backend's credentials: never the secret itself.
export function describeConfig(b: Pick<StorageBackend, "kind" | "configEnc">) {
  if (!b.configEnc) return null;
  const c = openConfig(b);
  if (b.kind === "mega") return `Account ${c.user?.replace(/^(.).*(@.*)$/, "$1•••$2")}`;
  if (b.kind === "gdrive") return c.rootFolderId ? "Token saved · custom folder" : "Token saved";
  if (b.kind === "rclone") return `Remote type ${/^\s*type\s*=\s*(\S+)/m.exec(c.config ?? "")?.[1] ?? "?"}`;
  return null;
}

// A backend as the page sees it.
export const shapeBackend = (b: { id: string; name: string; kind: string; drive: string | null; configEnc: string | null; status: string; statusNote: string | null; testedAt: Date | null; createdAt: Date }, fileCount = 0) => ({
  id: b.id, name: b.name, kind: b.kind, drive: b.drive, status: b.status, statusNote: b.statusNote, testedAt: b.testedAt, createdAt: b.createdAt,
  credentials: describeConfig(b), fileCount,
});

// ---- rclone ----
function run(args: string[], env: Record<string, string>, input?: Buffer): Promise<{ code: number; stdout: Buffer; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn("rclone", args, { env: { ...process.env, ...env }, timeout: TIMEOUT_MS });
    const out: Buffer[] = []; let err = "";
    child.stdout.on("data", (d) => out.push(d));
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => resolve({ code: -1, stdout: Buffer.alloc(0), stderr: e.message }));
    child.on("close", (code) => resolve({ code: code ?? -1, stdout: Buffer.concat(out), stderr: err.trim().split("\n").slice(-3).join(" ") }));
    child.stdin.end(input);
  });
}

async function remoteEnv(b: Pick<StorageBackend, "kind" | "configEnc">): Promise<Record<string, string>> {
  const c = openConfig(b);
  if (b.kind === "gdrive") return { RCLONE_CONFIG_PD_TYPE: "drive", RCLONE_CONFIG_PD_SCOPE: "drive", RCLONE_CONFIG_PD_TOKEN: c.token ?? "", ...(c.rootFolderId ? { RCLONE_CONFIG_PD_ROOT_FOLDER_ID: c.rootFolderId } : {}) };
  if (b.kind === "mega") {
    const obscured = (await run(["obscure", "-"], {}, Buffer.from(c.pass ?? ""))).stdout.toString().trim();
    return { RCLONE_CONFIG_PD_TYPE: "mega", RCLONE_CONFIG_PD_USER: c.user ?? "", RCLONE_CONFIG_PD_PASS: obscured };
  }
  const env: Record<string, string> = {};
  for (const line of (c.config ?? "").split(/\r?\n/)) {
    const m = /^\s*([\w-]+)\s*=\s*(.*)$/.exec(line);
    if (m) env[`RCLONE_CONFIG_PD_${m[1].toUpperCase().replace(/-/g, "_")}`] = m[2].trim();
  }
  return env;
}
const remotePath = (rel: string) => `PD:${REMOTE_DIR}/${rel.replace(/\\/g, "/")}`;
export const rcloneEnvFor = remoteEnv; // backups use the same remote for the encrypted cloud copy
export const rcloneRepo = (sub: string) => `rclone:PD:${REMOTE_DIR}/${sub}`;

// ---- operations ----
export async function testBackend(b: Pick<StorageBackend, "kind" | "drive" | "configEnc">): Promise<{ ok: boolean; note: string }> {
  try {
    if (b.kind === "local") {
      const root = localRoot(b.drive);
      await mkdir(root, { recursive: true });
      const probe = path.join(root, `.probe-${Date.now()}`);
      await writeFile(probe, "ok");
      await unlink(probe);
      return { ok: true, note: "Writable" };
    }
    const env = await remoteEnv(b);
    const mk = await run(["mkdir", `PD:${REMOTE_DIR}`], env);
    if (mk.code !== 0) return { ok: false, note: mk.stderr || "rclone failed" };
    const ls = await run(["lsjson", "--max-depth", "1", `PD:${REMOTE_DIR}`], env);
    return ls.code === 0 ? { ok: true, note: "Connected" } : { ok: false, note: ls.stderr || "rclone failed" };
  } catch (e) {
    return { ok: false, note: e instanceof Error ? e.message : "Failed" };
  }
}

export async function putBytes(b: StorageBackend | null, rel: string, data: Buffer) {
  if (!b || b.kind === "local") {
    const absolute = localPathOf(rel, b);
    if (!absolute) throw new Error("Invalid file path");
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, data);
    return;
  }
  const res = await run(["rcat", remotePath(rel)], await remoteEnv(b), data);
  if (res.code !== 0) throw new Error(`Upload to ${KIND_LABEL[b.kind as Kind]} failed: ${res.stderr}`);
}

// A whole file as a stream (remote backends; local files use localPathOf for Range support).
export async function remoteStream(b: StorageBackend, rel: string): Promise<ReadableStream> {
  const child = spawn("rclone", ["cat", remotePath(rel)], { env: { ...process.env, ...(await remoteEnv(b)) } });
  child.on("error", () => undefined);
  return Readable.toWeb(child.stdout) as ReadableStream;
}

export async function readBytes(b: StorageBackend | null, rel: string): Promise<Buffer> {
  if (!b || b.kind === "local") {
    const absolute = localPathOf(rel, b);
    if (!absolute) throw new Error("Invalid file path");
    const chunks: Buffer[] = [];
    for await (const c of createReadStream(absolute)) chunks.push(c as Buffer);
    return Buffer.concat(chunks);
  }
  const res = await run(["cat", remotePath(rel)], await remoteEnv(b));
  if (res.code !== 0) throw new Error(res.stderr || "Download failed");
  return res.stdout;
}

export async function removeBytes(b: StorageBackend | null, rel: string) {
  if (!b || b.kind === "local") {
    try { const absolute = localPathOf(rel, b); if (absolute) await unlink(absolute).catch(() => undefined); } catch { /* drive offline: the record goes, bytes stay */ }
    return;
  }
  await run(["deletefile", remotePath(rel)], await remoteEnv(b));
}

// SHA-256 of a file's bytes, streamed (videos never sit in memory).
export async function hashFile(file: { providerPath: string; backendId: string | null }) {
  const { createHash } = await import("node:crypto");
  const b = file.backendId ? await (await import("@/lib/prisma")).prisma.storageBackend.findUnique({ where: { id: file.backendId } }) : null;
  const hash = createHash("sha256");
  const stream = b && b.kind !== "local" ? Readable.fromWeb((await remoteStream(b, file.providerPath)) as import("node:stream/web").ReadableStream) : createReadStream(localPathOf(file.providerPath, b) ?? "");
  for await (const chunk of stream) hash.update(chunk as Buffer);
  return hash.digest("hex");
}
