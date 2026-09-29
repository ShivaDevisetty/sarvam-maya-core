import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files";

async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" | "USER" };
  const allowed = await canAccessModule(user.id, user.role, "FILES", needsWrite);
  return allowed ? { ...user, id: await dataOwnerOf(user.id) } : null;
}

function categoryFor(file: File) {
  const name = file.name.toLowerCase();
  if (/\.(zip|7z|rar|tar|gz)$/.test(name)) return "ZIP" as const;
  if (file.type.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|heic|svg)$/.test(name)) return "PHOTO" as const;
  if (file.type.startsWith("video/") || /\.(mp4|mov|avi|mkv|webm|m4v)$/.test(name)) return "VIDEO" as const;
  return "DOCUMENT" as const;
}

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const category = new URL(request.url).searchParams.get("category");
  const files = await prisma.fileRecord.findMany({
    where: { userId: user.id, ...(category === "ZIP" ? { fileName: { endsWith: ".zip", mode: "insensitive" } } : category ? { category: category as "PHOTO" | "VIDEO" | "DOCUMENT" } : {}) },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(files.map((file) => ({ ...file, category: categoryForName(file.fileName, file.category) })));
}

function categoryForName(fileName: string, storedCategory: string) {
  if (/\.(zip|7z|rar|tar|gz)$/i.test(fileName)) return "ZIP";
  return storedCategory;
}

export async function POST(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const incoming = formData.getAll("files").filter((value): value is File => value instanceof File);
  if (incoming.length === 0) return NextResponse.json({ error: "Choose at least one file" }, { status: 400 });

  const userFolder = path.join(storageRoot, user.id);
  await mkdir(userFolder, { recursive: true });
  const created = [];

  for (const file of incoming) {
    if (file.size > 100 * 1024 * 1024) return NextResponse.json({ error: `${file.name} is larger than 100 MB` }, { status: 413 });
    const safeName = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_");
    const storedName = `${randomUUID()}-${safeName}`;
    const relativePath = path.join(user.id, storedName);
    await writeFile(path.join(userFolder, storedName), Buffer.from(await file.arrayBuffer()));
    const type = categoryFor(file);
    const record = await prisma.fileRecord.create({ data: { userId: user.id, fileName: file.name, category: type === "ZIP" ? "OTHER" : type, providerPath: relativePath, sizeBytes: file.size, mimeType: file.type || "application/octet-stream" } });
    created.push({ ...record, category: type });
  }

  return NextResponse.json(created, { status: 201 });
}
