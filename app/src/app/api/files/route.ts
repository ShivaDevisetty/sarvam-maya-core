import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FILE_KINDS, kindOf, mismatch, toStored, type FileKind } from "@/lib/fileKinds";

export const runtime = "nodejs";

const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files";
const MAX_BYTES = 100 * 1024 * 1024;

async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" | "USER" };
  const allowed = await canAccessModule(user.id, user.role, "FILES", needsWrite);
  return allowed ? { ...user, id: await dataOwnerOf(user.id) } : null;
}

// GET /api/files[?category=PHOTO|VIDEO|DOCUMENT|ZIP]. The shelf is worked out from the name and type, so archives
// (stored as OTHER) and older rows land on the right one.
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const category = new URL(request.url).searchParams.get("category");
  const files = await prisma.fileRecord.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  const shaped = files.map((file) => ({ ...file, category: kindOf(file.fileName, file.mimeType) }));
  return NextResponse.json(category ? shaped.filter((file) => file.category === category) : shaped);
}

// POST /api/files (multipart: files[], category?). With a category, every file must belong to that shelf; the whole
// batch is checked before anything is written. Without one (e.g. Expenses account logos), the shelf is inferred.
export async function POST(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const incoming = formData.getAll("files").filter((value): value is File => value instanceof File);
  if (incoming.length === 0) return NextResponse.json({ error: "Choose at least one file" }, { status: 400 });

  const wanted = formData.get("category");
  if (wanted !== null && !FILE_KINDS.includes(wanted as FileKind)) return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  const problems = wanted ? incoming.map((file) => mismatch(file.name, file.type, wanted as FileKind)).filter(Boolean) : [];
  if (problems.length) return NextResponse.json({ error: problems.join(" ") }, { status: 400 });
  const tooBig = incoming.find((file) => file.size > MAX_BYTES);
  if (tooBig) return NextResponse.json({ error: `${tooBig.name} is larger than 100 MB` }, { status: 413 });

  const userFolder = path.join(storageRoot, user.id);
  await mkdir(userFolder, { recursive: true });
  const created = [];

  for (const file of incoming) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_");
    const storedName = `${randomUUID()}-${safeName}`;
    const relativePath = path.join(user.id, storedName);
    await writeFile(path.join(userFolder, storedName), Buffer.from(await file.arrayBuffer()));
    const kind = kindOf(file.name, file.type);
    const record = await prisma.fileRecord.create({ data: { userId: user.id, fileName: file.name, category: toStored(kind), providerPath: relativePath, sizeBytes: file.size, mimeType: file.type || "application/octet-stream" } });
    created.push({ ...record, category: kind });
  }

  return NextResponse.json(created, { status: 201 });
}
