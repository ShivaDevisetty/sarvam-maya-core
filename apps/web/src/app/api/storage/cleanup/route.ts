import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { hashFile } from "@/lib/storage/backends";
import { json, storageUser } from "@/lib/storage/guard";
import { clearThumbs } from "@/lib/storage/thumbs";

export const runtime = "nodejs";
export const maxDuration = 300; // finding duplicates reads every file that shares its size with another

// GET /api/storage/cleanup -> the admin's 50 biggest files (results only; deleting is a separate, confirmed step).
// Only the admin's own: members' files live in their own Drives, which the admin's tools don't read (ADR 0011).
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const files = await prisma.fileRecord.findMany({ where: { userId: auth.userId, deletedAt: null, sizeBytes: { gt: 0 } }, orderBy: { sizeBytes: "desc" }, take: 50, select: { id: true, fileName: true, folder: true, category: true, sizeBytes: true, createdAt: true } });
  return json({ files });
}

// POST /api/storage/cleanup { action: "cache" | "duplicates" }
//   cache       delete the thumbnails (made again when needed)
//   duplicates  identical files, found by size then SHA-256 (results only; hashes are kept for the next scan)
// ponytail: duplicates run inside this request (up to 5 minutes on Vercel), fine for a personal library; a
// background queue only if a scan ever runs out of time.
export async function POST(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const { action } = await request.json().catch(() => ({}));
  if (action === "cache") {
    const thumbs = await clearThumbs();
    await audit(auth.userId, "data-storage", "cleanup.cache", null, { thumbs });
    return json({ thumbs });
  }
  if (action === "duplicates") {
    await audit(auth.userId, "data-storage", "cleanup.duplicates-scan");
    const files = await prisma.fileRecord.findMany({ where: { userId: auth.userId, deletedAt: null, sizeBytes: { gt: 0 } }, orderBy: { createdAt: "asc" } });
    const bySize = new Map<number, typeof files>();
    for (const f of files) bySize.set(f.sizeBytes, [...(bySize.get(f.sizeBytes) ?? []), f]);
    const candidates = [...bySize.values()].filter((g) => g.length > 1).flat(); // a unique size can't be a duplicate
    for (const f of candidates) {
      if (!f.sha256) f.sha256 = await hashFile(f).then(async (h) => (await prisma.fileRecord.update({ where: { id: f.id }, data: { sha256: h } })).sha256, () => null);
    }
    const byHash = new Map<string, typeof files>();
    for (const f of candidates) if (f.sha256) byHash.set(f.sha256, [...(byHash.get(f.sha256) ?? []), f]);
    const groups = [...byHash.values()].filter((g) => g.length > 1).map((g) => ({ size: g[0].sizeBytes, files: g.map((f) => ({ id: f.id, fileName: f.fileName, folder: f.folder, createdAt: f.createdAt })) }));
    return json({ groups, scanned: files.length, wasted: groups.reduce((n, g) => n + g.size * (g.files.length - 1), 0) });
  }
  return json({ error: "Unknown action" }, 400);
}
