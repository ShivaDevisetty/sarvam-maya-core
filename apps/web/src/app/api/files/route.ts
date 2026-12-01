import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FILE_KINDS, mismatch, shelfOf, type FileKind } from "@/lib/fileKinds";
import { contentProblem, HEAD_BYTES } from "@/lib/fileContent";
import { cleanFolder, saveUpload, uploadProblem } from "@/lib/fileStore";

export const runtime = "nodejs";

async function getUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" };
  const allowed = isAdmin(user.role);
  return allowed ? { ...user, id: await dataOwnerOf(user.id) } : null;
}

// GET /api/files[?category=PHOTO|VIDEO|DOCUMENT|ZIP]. The shelf comes from shelfOf (name and type, but Documents-shelf
// rows stay on Documents). Each file carries its folder (null = shelf root).
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const category = new URL(request.url).searchParams.get("category");
  const files = await prisma.fileRecord.findMany({ where: { userId: user.id, deletedAt: null }, orderBy: { createdAt: "desc" } });
  const shaped = files.map((file) => ({ ...file, category: shelfOf(file) }));
  return NextResponse.json(category ? shaped.filter((file) => file.category === category) : shaped);
}

// POST /api/files (multipart: files[], category?, folder?). With a category, every file must belong to that shelf; the
// whole batch is checked before anything is written. Without one (e.g. Expenses account logos), the shelf is inferred.
// `folder` puts the files in a folder of that shelf (e.g. uploading while "Photos > My IDs" is open).
export async function POST(request: Request) {
  const user = await getUser();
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
  const problem = await uploadProblem(incoming);
  if (problem) return NextResponse.json({ error: problem }, { status: 413 });

  for (const file of incoming) {
    const wrong = contentProblem(file.name, file.type, new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()));
    if (wrong) return NextResponse.json({ error: wrong }, { status: 415 });
  }

  const created = [];
  // shelf=DOCUMENT keeps a module's image upload (e.g. a bank logo from Spending) off the Photos shelf.
  const shelf = formData.get("shelf") === "DOCUMENT" ? ("DOCUMENT" as const) : undefined;
  for (const file of incoming) created.push(await saveUpload(user.id, file, { folder, shelf }));
  return NextResponse.json(created, { status: 201 });
}
