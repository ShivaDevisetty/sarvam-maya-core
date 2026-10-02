import { createReadStream } from "fs";
import { open, stat } from "fs/promises";
import { Readable } from "stream";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TEXT_EXT, extensionOf } from "@/lib/fileKinds";
import { isVaultShortcut } from "@/lib/vault/files";
import { DriveOffline, localPathOf, remoteStream, removeBytes } from "@/lib/storage/backends";
import { getSettings } from "@/lib/storage/settings";
import { thumbFor } from "@/lib/storage/thumbs";

export const runtime = "nodejs";


async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" };
  const allowed = isAdmin(user.role);
  return allowed ? { ...user, id: await dataOwnerOf(user.id) } : null;
}


// What may be shown inside the browser (?inline=1). Everything else is always a download. Text documents are sent as
// text/plain, never as HTML, and every inline response except PDF is sandboxed, so an uploaded file can't run script.
// Browsers (and phones) sometimes upload with a generic type, so the extension decides when it's known. QuickTime
// (.mov, iPhone video) is sent as video/mp4 so Chrome and Edge try to play it; Safari plays either.
const INLINE_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", jfif: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", avif: "image/avif",
  svg: "image/svg+xml", bmp: "image/bmp", ico: "image/x-icon", heic: "image/heic", heics: "image/heic", heif: "image/heif", hif: "image/heif",
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/mp4", qt: "video/mp4", hevc: "video/mp4", webm: "video/webm", mkv: "video/webm", ogv: "video/ogg", "3gp": "video/3gpp",
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac", pdf: "application/pdf",
};
function inlineType(fileName: string, mimeType: string) {
  if (TEXT_EXT.test(fileName)) return "text/plain; charset=utf-8";
  const byExt = INLINE_BY_EXT[extensionOf(fileName)];
  if (byExt) return byExt;
  if (/^(image|video|audio)\//.test(mimeType) || mimeType === "application/pdf") return mimeType;
  return null;
}

// ZIP contents from the central directory (names and sizes only; nothing is extracted). No ZIP64 support.
async function zipEntries(absolute: string, size: number) {
  const handle = await open(absolute, "r");
  try {
    const tailLength = Math.min(size, 65557);
    const tail = Buffer.alloc(tailLength);
    await handle.read(tail, 0, tailLength, size - tailLength);
    const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (eocd < 0) return null;
    const count = tail.readUInt16LE(eocd + 10), cdSize = tail.readUInt32LE(eocd + 12), cdOffset = tail.readUInt32LE(eocd + 16);
    if (cdOffset + cdSize > size) return null;
    const cd = Buffer.alloc(cdSize);
    await handle.read(cd, 0, cdSize, cdOffset);
    const entries: { name: string; size: number; compressed: number; folder: boolean }[] = [];
    for (let at = 0, i = 0; i < count && i < 2000 && at + 46 <= cd.length && cd.readUInt32LE(at) === 0x02014b50; i++) {
      const nameLength = cd.readUInt16LE(at + 28), extra = cd.readUInt16LE(at + 30), comment = cd.readUInt16LE(at + 32);
      const name = cd.toString("utf8", at + 46, at + 46 + nameLength);
      entries.push({ name, size: cd.readUInt32LE(at + 24), compressed: cd.readUInt32LE(at + 20), folder: name.endsWith("/") });
      at += 46 + nameLength + extra + comment;
    }
    return entries;
  } finally {
    await handle.close();
  }
}

// GET /api/files/<id>            download (supports Range, streamed from disk)
// GET /api/files/<id>?inline=1   show in the browser when the type is safe to (photos, videos, audio, PDF, text)
// GET /api/files/<id>?list=1     ZIP contents as JSON
// GET /api/files/<id>?thumb=1    a 400 px JPEG thumbnail (photos)
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const file = await prisma.fileRecord.findFirst({ where: { id, userId: user.id } });
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });
  // A Vault shortcut has no bytes here: the file is opened from the vault, with a reason and the view password.
  if (isVaultShortcut(file.providerPath)) return NextResponse.json({ error: "This file is locked in the Password Vault", vault: true }, { status: 409 });
  const search = new URL(request.url).searchParams;
  // ?thumb=1: the small JPEG for the Photos grid (made on first request). 404 = show the full photo instead.
  if (search.get("thumb") === "1") {
    const thumb = (await getSettings()).thumbnails ? await thumbFor(file).catch(() => null) : null;
    if (thumb) return new Response(new Uint8Array(thumb), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
    return NextResponse.json({ error: "No thumbnail" }, { status: 404 });
  }
  // Files on a cloud backend stream through rclone (whole file; no seeking or ZIP listing).
  const backend = file.backendId ? await prisma.storageBackend.findUnique({ where: { id: file.backendId } }) : null;
  if (backend && backend.kind !== "local") {
    if (search.get("list") === "1") return NextResponse.json({ entries: null, reason: "This archive is stored in the cloud. Save it to open it." });
    const inlineRemote = search.get("inline") === "1" ? inlineType(file.fileName, file.mimeType) : null;
    return new Response(await remoteStream(backend, file.providerPath), { headers: {
      "Content-Type": inlineRemote ?? file.mimeType, "Content-Disposition": `${inlineRemote ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=300",
      ...(inlineRemote && inlineRemote !== "application/pdf" ? { "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'" } : {}),
    } });
  }
  let absolute: string | null;
  try { absolute = localPathOf(file.providerPath, backend); }
  catch (e) { if (e instanceof DriveOffline) return NextResponse.json({ error: e.message }, { status: 503 }); throw e; }
  if (!absolute) return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  const info = await stat(absolute).catch(() => null);
  if (!info) return NextResponse.json({ error: "The file is missing from storage" }, { status: 404 });

  if (search.get("list") === "1") {
    if (!/\.zip$/i.test(file.fileName)) return NextResponse.json({ entries: null, reason: "Only .zip archives can be listed. Save the file to open it." });
    const entries = await zipEntries(absolute, info.size).catch(() => null);
    return NextResponse.json(entries ? { entries } : { entries: null, reason: "This archive couldn't be read." });
  }

  const inline = search.get("inline") === "1" ? inlineType(file.fileName, file.mimeType) : null;
  const headers: Record<string, string> = {
    "Content-Type": inline ?? file.mimeType,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=300",
  };
  if (inline && inline !== "application/pdf") headers["Content-Security-Policy"] = "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'";

  // Range requests let videos seek without loading the whole file.
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    if (start > end || start >= info.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    const stream = Readable.toWeb(createReadStream(absolute, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${info.size}`, "Content-Length": String(end - start + 1) } });
  }
  const stream = Readable.toWeb(createReadStream(absolute)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(info.size) } });
}

// PATCH /api/files/<id> { hidden: boolean } hides or unhides a file (Files > View > Show > Hidden items).
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (typeof body?.hidden !== "boolean") return NextResponse.json({ error: "hidden (true or false) is required" }, { status: 400 });
  const { id } = await params;
  const updated = await prisma.fileRecord.updateMany({ where: { id, userId: user.id }, data: { hidden: body.hidden } });
  if (!updated.count) return NextResponse.json({ error: "File not found" }, { status: 404 });
  return NextResponse.json({ id, hidden: body.hidden });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const file = await prisma.fileRecord.findFirst({ where: { id, userId: user.id } });
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  // Deleting a Vault shortcut removes only the shortcut; the attachment stays in Vaultwarden.
  if (isVaultShortcut(file.providerPath)) await prisma.vaultFile.deleteMany({ where: { shortcutFileId: id } });
  else await removeBytes(file.backendId ? await prisma.storageBackend.findUnique({ where: { id: file.backendId } }) : null, file.providerPath);
  await prisma.fileRecord.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
