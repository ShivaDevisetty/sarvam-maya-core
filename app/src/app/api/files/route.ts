import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FILE_KINDS, kindOf, mismatch, type FileKind } from "@/lib/fileKinds";
import { cleanFolder, MAX_UPLOAD_BYTES, saveUpload } from "@/lib/fileStore";

export const runtime = "nodejs";

async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" };
  const allowed = isAdmin(user.role);
  return allowed ? { ...user, id: await dataOwnerOf(user.id) } : null;
}

// GET /api/files[?category=PHOTO|VIDEO|DOCUMENT|ZIP]. The shelf is worked out from the name and type, so archives
// (stored as OTHER) and older rows land on the right one. Each file carries its folder (null = shelf root).
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const category = new URL(request.url).searchParams.get("category");
  const files = await prisma.fileRecord.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  // Vault shortcuts always sit on the Documents shelf, whatever the attachment type.
  const shaped = files.map((file) => ({ ...file, category: file.providerPath.startsWith("vault:") ? ("DOCUMENT" as const) : kindOf(file.fileName, file.mimeType) }));
  return NextResponse.json(category ? shaped.filter((file) => file.category === category) : shaped);
}

// POST /api/files (multipart: files[], category?, folder?). With a category, every file must belong to that shelf; the
// whole batch is checked before anything is written. Without one (e.g. Expenses account logos), the shelf is inferred.
// `folder` puts the files in a folder of that shelf (e.g. uploading while "Photos > Identity & Legal" is open).
export async function POST(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const incoming = formData.getAll("files").filter((value): value is File => value instanceof File);
  if (incoming.length === 0) return NextResponse.json({ error: "Choose at least one file" }, { status: 400 });

  const wanted = formData.get("category");
  if (wanted !== null && !FILE_KINDS.includes(wanted as FileKind)) return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  const folder = cleanFolder(formData.get("folder"));
  if (folder === undefined) return NextResponse.json({ error: "Folder names are up to 60 characters, without / \\ : * ? \" < > |" }, { status: 400 });
  const problems = wanted ? incoming.map((file) => mismatch(file.name, file.type, wanted as FileKind)).filter(Boolean) : [];
  if (problems.length) return NextResponse.json({ error: problems.join(" ") }, { status: 400 });
  const tooBig = incoming.find((file) => file.size > MAX_UPLOAD_BYTES);
  if (tooBig) return NextResponse.json({ error: `${tooBig.name} is larger than 100 MB` }, { status: 413 });

  const created = [];
  for (const file of incoming) created.push(await saveUpload(user.id, file, { folder }));
  return NextResponse.json(created, { status: 201 });
}
