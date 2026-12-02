import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser, dataOwnerOf } from "@/lib/auth";
import { checkedType, contentProblem, HEAD_BYTES } from "@/lib/fileContent";
import { prisma } from "@/lib/prisma";
import { recordUpload, uploadProblem } from "@/lib/fileStore";
import { MEMBER_FILE_QUOTA_EXCEEDED, MEMBER_FILE_QUOTA_MESSAGE, memberFilesFull } from "@/lib/quotasCore";
import { NOT_CONFIGURED_MESSAGE, STORAGE_NOT_CONFIGURED } from "@/lib/storage/backends";
import { driveDelete, driveDownload, driveMeta, readDriveConfig } from "@/lib/storage/googleDrive";

export const runtime = "nodejs";

async function getOwner() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  return user && isAuthorizedUser(user.role) ? { userId: await dataOwnerOf(user.id), role: user.role } : null;
}

// POST /api/files/uploads/finish { id } -> records a file the browser has just uploaded to Google Drive (see
// /api/files/uploads). Drive's own name, size and type are used, and the folder and shelf this server set when the
// upload started (appProperties); a file from another owner, or outside the account's own Drive folders, is refused.
// A PDF or picture is also checked by its first bytes, read from Drive (4 KB), and deleted from there when it isn't one.
export async function POST(request: Request) {
  const owner = await getOwner();
  if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { userId } = owner;
  const { id } = await request.json().catch(() => ({}));
  if (typeof id !== "string" || !/^[\w-]{10,200}$/.test(id)) return NextResponse.json({ error: "Unknown upload" }, { status: 400 });
  const drive = await readDriveConfig(userId);
  if (!drive) return NextResponse.json({ code: STORAGE_NOT_CONFIGURED, message: NOT_CONFIGURED_MESSAGE, error: NOT_CONFIGURED_MESSAGE }, { status: 400 });
  if (await prisma.fileRecord.findFirst({ where: { provider: "GOOGLE_DRIVE", providerPath: id }, select: { id: true } })) {
    return NextResponse.json({ error: "That file is already added" }, { status: 409 });
  }

  const meta = await driveMeta(drive, id).catch(() => null);
  const inAppFolder = !!meta?.parents?.some((p) => Object.values(drive.folders).includes(p));
  if (!meta || meta.appProperties?.owner !== userId || !inAppFolder) return NextResponse.json({ error: "Upload not found" }, { status: 404 });

  const file = { name: meta.name, size: Number(meta.size ?? 0), type: meta.mimeType };
  const problem = await uploadProblem([file]);
  if (problem) {
    await driveDelete(drive, id);
    return NextResponse.json({ error: problem }, { status: 413 });
  }
  if (checkedType(file.name, file.type)) {
    // An empty file has no bytes to ask for (Drive answers 416).
    const read = () => driveDownload(drive, id, `bytes=0-${HEAD_BYTES - 1}`).then((res) => res.arrayBuffer()).then((b) => new Uint8Array(b)).catch(() => null);
    const head = file.size === 0 ? new Uint8Array() : (await read()) ?? (await read());
    // Unchecked, it isn't kept: the upload client doesn't ask again, so a file left in Drive would have no record.
    if (!head) {
      await driveDelete(drive, id).catch(() => undefined);
      return NextResponse.json({ error: `${file.name} couldn't be read back from Google Drive to check it, so it wasn't kept. Try again in a minute.` }, { status: 502 });
    }
    const wrong = contentProblem(file.name, file.type, head);
    if (wrong) {
      await driveDelete(drive, id);
      return NextResponse.json({ error: wrong }, { status: 415 });
    }
  }
  // Checked again here: uploads started side by side all passed the check at the start.
  if (owner.role === "MEMBER" && memberFilesFull(owner.role, await prisma.fileRecord.count({ where: { userId, deletedAt: null } }), 1)) {
    await driveDelete(drive, id);
    return NextResponse.json({ code: MEMBER_FILE_QUOTA_EXCEEDED, message: MEMBER_FILE_QUOTA_MESSAGE, error: MEMBER_FILE_QUOTA_MESSAGE }, { status: 403 });
  }
  const record = await recordUpload(userId, file, { provider: "GOOGLE_DRIVE", providerPath: id }, {
    folder: meta.appProperties.folder ?? null, shelf: meta.appProperties.shelf === "DOCUMENT" ? "DOCUMENT" : undefined,
  });
  return NextResponse.json(record, { status: 201 });
}
