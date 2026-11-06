import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser, dataOwnerOf } from "@/lib/auth";
import { FILE_KINDS, mismatch, type FileKind } from "@/lib/fileKinds";
import { cleanFolder, uploadProblem } from "@/lib/fileStore";
import { driveFolderOf, StorageUnavailable, STORAGE_NOT_CONFIGURED, uploadTarget } from "@/lib/storage/backends";
import { startUpload } from "@/lib/storage/googleDrive";
import { prisma } from "@/lib/prisma";
import { MEMBER_FILE_QUOTA_EXCEEDED, MEMBER_FILE_QUOTA_MESSAGE, memberFilesFull } from "@/lib/quotasCore";

export const runtime = "nodejs";

// The admin, or a member uploading for Fitness or Spending: each into their own Google Drive (ADR 0011).
async function getOwner() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  return user && isAuthorizedUser(user.role) ? { userId: await dataOwnerOf(user.id), role: user.role } : null;
}

// POST /api/files/uploads { files: [{ name, size, type }], category?, folder?, shelf? } -> where the browser sends
// the bytes (lib/uploadClient.ts does all of this). Without the account's own Drive on Vercel: 400
// { code: "STORAGE_NOT_CONFIGURED", message }. A member at 500 files: 403 { code: "MEMBER_FILE_QUOTA_EXCEEDED", message }.
//   { mode: "local" }                  POST them to /api/files as multipart (development: local storage)
//   { mode: "drive", uploads: [{ url }] }  PUT each file straight to Google Drive at its url, then
//                                      POST /api/files/uploads/finish { id } with the id Drive answers with
// The checks /api/files makes run first, on the names and sizes, so nothing is uploaded that would be refused.
export async function POST(request: Request) {
  const owner = await getOwner();
  if (!owner) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { userId } = owner;

  const body = await request.json().catch(() => null);
  const files = (Array.isArray(body?.files) ? (body.files as Record<string, unknown>[]) : [])
    .filter((f) => f && typeof f.name === "string" && f.name && Number.isSafeInteger(f.size) && (f.size as number) >= 0)
    .map((f) => ({ name: String(f.name).slice(0, 255), size: f.size as number, type: typeof f.type === "string" ? f.type.slice(0, 127) : "" }));
  if (!files.length || files.length > 50) return NextResponse.json({ error: "Choose 1 to 50 files" }, { status: 400 });
  if (owner.role === "MEMBER" && memberFilesFull(owner.role, await prisma.fileRecord.count({ where: { userId, deletedAt: null } }), files.length)) {
    return NextResponse.json({ code: MEMBER_FILE_QUOTA_EXCEEDED, message: MEMBER_FILE_QUOTA_MESSAGE, error: MEMBER_FILE_QUOTA_MESSAGE }, { status: 403 });
  }
  const wanted = body.category ?? null;
  if (wanted !== null && !FILE_KINDS.includes(wanted as FileKind)) return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  const folder = cleanFolder(body.folder);
  if (folder === undefined) return NextResponse.json({ error: "Folder names are up to 60 characters, without / \\ : * ? \" < > |" }, { status: 400 });
  const problems = wanted ? files.map((f) => mismatch(f.name, f.type, wanted as FileKind)).filter(Boolean) : [];
  if (problems.length) return NextResponse.json({ error: problems.join(" ") }, { status: 400 });
  const problem = await uploadProblem(files);
  if (problem) return NextResponse.json({ error: problem }, { status: 413 });

  let target;
  try { target = await uploadTarget(userId); }
  catch (e) {
    if (e instanceof StorageUnavailable) return NextResponse.json({ code: STORAGE_NOT_CONFIGURED, message: e.message, error: e.message }, { status: 400 });
    throw e;
  }
  if (target.provider === "LOCAL") return NextResponse.json({ mode: "local" });

  // Set by this server and read back by /finish: whose file it is and where it goes.
  const appProperties = { owner: userId, ...(folder ? { folder } : {}), ...(body.shelf === "DOCUMENT" ? { shelf: "DOCUMENT" } : {}) };
  const origin = request.headers.get("origin") ?? undefined;
  const uploads = [];
  for (const f of files) {
    uploads.push({ url: await startUpload(target.drive, { name: f.name, mimeType: f.type || "application/octet-stream", size: f.size, folder: driveFolderOf(folder), appProperties }, origin) });
  }
  return NextResponse.json({ mode: "drive", uploads });
}
