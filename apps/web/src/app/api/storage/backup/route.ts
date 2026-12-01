import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { dataOwnerOf } from "@/lib/auth";
import { exportStream } from "@/lib/storage/exportImport";
import { storageUser } from "@/lib/storage/guard";
import { DriveError, latestDriveBackup, putDriveBackup, readDriveConfig } from "@/lib/storage/googleDrive";

export const runtime = "nodejs";
export const maxDuration = 300;

// Back up to Drive (the rail's card; admins only, like Export everything): the export zip without files, built here and
// saved in this account's own Google Drive. Nothing comes back to the browser but the date and size, so the 4.5 MB
// response limit never applies; without files the zip is a few MB and well inside 300 s.
const MAX_BYTES = 200 * 1024 * 1024; // far above a real export without files; stops a runaway zip filling the function's memory
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function exportBytes(userId: string): Promise<Buffer | null> {
  const reader = exportStream(false, userId).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) { await reader.cancel(); return null; }
    parts.push(value);
  }
  return Buffer.concat(parts);
}

// GET /api/storage/backup -> { connected, last: { at, size } | null }
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const drive = await readDriveConfig(auth.userId);
  if (!drive) return json({ connected: false, last: null });
  try {
    return json({ connected: true, last: await latestDriveBackup(drive) });
  } catch (error) {
    if (!(error instanceof DriveError)) throw error;
    return json({ connected: true, last: null, error: "Couldn't reach Google Drive." }, 502);
  }
}

// POST /api/storage/backup -> a new backup in Drive; { connected, last }
export async function POST() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const drive = await readDriveConfig(auth.userId);
  if (!drive) return json({ error: "Connect Google Drive in Settings › Data & Storage first." }, 409);
  try {
    const last = await latestDriveBackup(drive);
    if (last && Date.now() - Date.parse(last.at) < 60_000) return json({ error: "A backup was made less than a minute ago." }, 429);
    const data = await exportBytes(await dataOwnerOf(auth.userId));
    if (!data) return json({ error: "The backup is too large to make in one go. Use Export everything in Settings › Sync & Backup." }, 413);
    const at = new Date();
    await putDriveBackup(drive, `sarvix-backup-${at.toISOString().slice(0, 16).replace(/[:T]/g, "-")}.zip`, data);
    await audit(auth.userId, "data-storage", "backup.drive", null, { size: data.length });
    return json({ connected: true, last: { at: at.toISOString(), size: data.length } });
  } catch (error) {
    if (!(error instanceof DriveError)) throw error;
    return json({ error: "Google Drive refused the backup. Try again, or reconnect Drive in Settings › Data & Storage." }, 502);
  }
}
