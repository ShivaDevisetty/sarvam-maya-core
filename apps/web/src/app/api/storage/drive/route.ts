import { getServerSession } from "next-auth";
import { audit } from "@/lib/audit";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";
import { disconnectDrive, driveConfigured, driveFileIds, readDriveConfig, type DriveConfig } from "@/lib/storage/googleDrive";

// Files in the account's Drive folders that no record points to: mostly uploads whose tab closed before /api/files/
// uploads/finish. Only files over a day old count, so one still uploading isn't. Read only; null when Drive can't be listed.
async function untrackedFiles(drive: DriveConfig, userId: string) {
  try {
    const ids = await driveFileIds(drive, new Date(Date.now() - 86_400_000));
    const known = new Set((await prisma.fileRecord.findMany({ where: { userId, provider: "GOOGLE_DRIVE" }, select: { providerPath: true } })).map((f) => f.providerPath));
    return ids.filter((id) => !known.has(id)).length;
  } catch {
    return null;
  }
}

// GET /api/storage/drive -> the admin's own Google Drive as Settings > Data & Storage may see it (never the token).
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const [drive, driveFiles, localFiles] = await Promise.all([
    readDriveConfig(auth.userId),
    prisma.fileRecord.count({ where: { userId: auth.userId, provider: "GOOGLE_DRIVE" } }),
    prisma.fileRecord.count({ where: { userId: auth.userId, provider: "LOCAL" } }),
  ]);
  const untracked = drive ? await untrackedFiles(drive, auth.userId) : null;
  return json({ configured: driveConfigured(), connected: !!drive, email: drive?.email ?? null, driveFiles, localFiles, untracked, needsDrive: !!process.env.VERCEL });
}

// DELETE /api/storage/drive -> disconnects the signed-in account's own Drive (admin or member). Its files stay in that
// Drive and come back when the same Google account is connected again.
export async function DELETE() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return json({ error: "Unauthorized" }, 401);
  if (!(await disconnectDrive(user.id))) return json({ error: "Google Drive isn't connected" }, 404);
  await audit(user.id, "data-storage", "drive.disconnect", null);
  return json({ connected: false });
}
