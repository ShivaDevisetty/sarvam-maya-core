import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FileRecord } from "@prisma/client";
import { MODULE_FOLDERS } from "@/lib/moduleFolders";
import { driveCopy, driveDelete, driveDownload, putDriveFile, readDriveConfig, type DriveConfig, type DriveFolder } from "./googleDrive";

// Where a file's bytes live (FileRecord.provider): GOOGLE_DRIVE, or LOCAL, a folder on this machine
// (STORAGE_LOCAL_PATH) for development and CI. Vercel has no lasting disk, so there new files need Drive.
export const storageRoot = path.resolve(process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files");
export type Stored = Pick<FileRecord, "provider" | "providerPath">;
// A stored file and its owner: a Drive file is reached with its owner's own connection (ADR 0011).
export type Owned = Stored & Pick<FileRecord, "userId">;

export class StorageUnavailable extends Error {}
export const STORAGE_NOT_CONFIGURED = "STORAGE_NOT_CONFIGURED";
export const NOT_CONFIGURED_MESSAGE = "Please connect your personal Google Drive in Account settings before uploading files.";

// Where this account's new files go: its own Drive once connected, else the local folder (development and CI only;
// Vercel keeps no files, so there an account without Drive can't upload).
export async function uploadTarget(userId: string): Promise<{ provider: "GOOGLE_DRIVE"; drive: DriveConfig } | { provider: "LOCAL" }> {
  const drive = await readDriveConfig(userId);
  if (drive) return { provider: "GOOGLE_DRIVE", drive };
  if (process.env.VERCEL) throw new StorageUnavailable(NOT_CONFIGURED_MESSAGE);
  return { provider: "LOCAL" };
}

// Net Worth documents sit in their own Drive folder; everything else in Files.
export const driveFolderOf = (folder: string | null | undefined): DriveFolder => (folder === MODULE_FOLDERS.banking ? "Banking" : "Files");

// Absolute path for a local file; null when it would escape the storage folder.
export function localPathOf(rel: string) {
  const absolute = path.resolve(storageRoot, rel);
  return absolute.startsWith(storageRoot + path.sep) ? absolute : null;
}

async function driveOf(userId: string) {
  const c = await readDriveConfig(userId);
  if (!c) throw new StorageUnavailable("This account's Google Drive is not connected");
  return c;
}

// Saves bytes as a new file for this owner, in the owner's own Drive, and returns where they went.
export async function putBytes(file: { name: string; mimeType: string; folder: string | null }, data: Buffer, ownerId: string): Promise<Stored> {
  const target = await uploadTarget(ownerId);
  if (target.provider === "GOOGLE_DRIVE") {
    const id = await putDriveFile(target.drive, { name: file.name, mimeType: file.mimeType, folder: driveFolderOf(file.folder), appProperties: { owner: ownerId } }, data);
    return { provider: "GOOGLE_DRIVE", providerPath: id };
  }
  const rel = path.join(ownerId, `${randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._ -]/g, "_")}`);
  const absolute = localPathOf(rel);
  if (!absolute) throw new Error("Invalid file path");
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, data);
  return { provider: "LOCAL", providerPath: rel };
}

// A copy of a stored file, kept where the original is (Drive copies it without a download).
export async function copyBytes(file: Owned & { folder: string | null; mimeType: string }, name: string, ownerId: string): Promise<Stored> {
  if (file.provider === "GOOGLE_DRIVE" && file.userId === ownerId) return { provider: "GOOGLE_DRIVE", providerPath: await driveCopy(await driveOf(ownerId), file.providerPath, name, driveFolderOf(file.folder)) };
  return putBytes({ name, mimeType: file.mimeType, folder: file.folder }, await readBytes(file), ownerId);
}

// Drive's response for a Drive file (status, headers, body stream), read with its owner's connection; local files
// are read from disk instead. `range` is passed through, so a 206 with Content-Range comes back for a Range request.
export async function driveStream(file: Owned, range?: string | null) {
  return driveDownload(await driveOf(file.userId), file.providerPath, range);
}

export async function readBytes(file: Owned): Promise<Buffer> {
  if (file.provider === "GOOGLE_DRIVE") return Buffer.from(await (await driveStream(file)).arrayBuffer());
  const absolute = localPathOf(file.providerPath);
  if (!absolute) throw new Error("Invalid file path");
  const chunks: Buffer[] = [];
  for await (const c of createReadStream(absolute)) chunks.push(c as Buffer);
  return Buffer.concat(chunks);
}

export async function removeBytes(file: Owned) {
  if (file.provider === "GOOGLE_DRIVE") return driveDelete(await driveOf(file.userId), file.providerPath);
  const absolute = localPathOf(file.providerPath);
  if (absolute) await unlink(absolute).catch(() => undefined);
}

// SHA-256 of a file's bytes, streamed (videos never sit in memory).
export async function hashFile(file: Owned) {
  const { createHash } = await import("node:crypto");
  const { Readable } = await import("node:stream");
  const hash = createHash("sha256");
  const stream = file.provider === "GOOGLE_DRIVE"
    ? Readable.fromWeb((await driveStream(file)).body as import("node:stream/web").ReadableStream)
    : createReadStream(localPathOf(file.providerPath) ?? "");
  for await (const chunk of stream) hash.update(chunk as Buffer);
  return hash.digest("hex");
}
