import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";
import { driveConfigured, readDriveConfig } from "@/lib/storage/googleDrive";

// GET /api/storage/drive -> the Google Drive connection as the page may see it (never the token).
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const [drive, driveFiles, localFiles] = await Promise.all([
    readDriveConfig(),
    prisma.fileRecord.count({ where: { provider: "GOOGLE_DRIVE" } }),
    prisma.fileRecord.count({ where: { provider: "LOCAL" } }),
  ]);
  return json({ configured: driveConfigured(), connected: !!drive, email: drive?.email ?? null, driveFiles, localFiles, needsDrive: !!process.env.VERCEL });
}
