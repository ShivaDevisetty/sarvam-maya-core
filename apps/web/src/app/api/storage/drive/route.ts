import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";
import { driveConfigured, driveFileIds, readDriveConfig, type DriveConfig } from "@/lib/storage/googleDrive";

// Files in the app's Drive folders that no record points to: mostly uploads whose tab closed before /api/files/uploads/
// finish. Only files over a day old count, so one still uploading isn't. Read only; null when Drive can't be listed.
async function untrackedFiles(drive: DriveConfig) {
  try {
    const ids = await driveFileIds(drive, new Date(Date.now() - 86_400_000));
    const known = new Set((await prisma.fileRecord.findMany({ where: { provider: "GOOGLE_DRIVE" }, select: { providerPath: true } })).map((f) => f.providerPath));
    return ids.filter((id) => !known.has(id)).length;
  } catch {
    return null;
  }
}

// GET /api/storage/drive -> the Google Drive connection as the page may see it (never the token).
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const [drive, driveFiles, localFiles] = await Promise.all([
    readDriveConfig(),
    prisma.fileRecord.count({ where: { provider: "GOOGLE_DRIVE" } }),
    prisma.fileRecord.count({ where: { provider: "LOCAL" } }),
  ]);
  const untracked = drive ? await untrackedFiles(drive) : null;
  return json({ configured: driveConfigured(), connected: !!drive, email: drive?.email ?? null, driveFiles, localFiles, untracked, needsDrive: !!process.env.VERCEL });
}
