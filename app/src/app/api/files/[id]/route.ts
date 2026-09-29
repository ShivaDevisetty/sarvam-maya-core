import { readFile, unlink } from "fs/promises";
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

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const file = await prisma.fileRecord.findFirst({ where: { id, userId: user.id } });
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const absolutePath = path.resolve(storageRoot, file.providerPath);
  if (!absolutePath.startsWith(path.resolve(storageRoot))) return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  const content = await readFile(absolutePath);
  return new Response(content, { headers: { "Content-Type": file.mimeType, "Content-Disposition": `attachment; filename="${file.fileName.replace(/"/g, "")}"` } });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const file = await prisma.fileRecord.findFirst({ where: { id, userId: user.id } });
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  await unlink(path.resolve(storageRoot, file.providerPath)).catch(() => undefined);
  await prisma.fileRecord.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
