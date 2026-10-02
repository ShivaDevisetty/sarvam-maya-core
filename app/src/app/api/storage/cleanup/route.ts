import { rm } from "node:fs/promises";
import { audit } from "@/lib/audit";
import { startJob } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";
import { clearThumbs } from "@/lib/storage/thumbs";

// GET /api/storage/cleanup?large=1 -> the 50 biggest files (results only; deleting is a separate, confirmed step).
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const files = await prisma.fileRecord.findMany({ where: { deletedAt: null, sizeBytes: { gt: 0 }, NOT: { providerPath: { startsWith: "vault:" } } }, orderBy: { sizeBytes: "desc" }, take: 50, select: { id: true, fileName: true, folder: true, category: true, sizeBytes: true, createdAt: true } });
  return json({ files });
}

// POST /api/storage/cleanup { action: "cache" | "duplicates" }
//   cache       delete the thumbnail and restic caches (made again when needed)
//   duplicates  background job that finds identical files (results only)
export async function POST(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const { action } = await request.json().catch(() => ({}));
  if (action === "cache") {
    const thumbs = await clearThumbs();
    await rm("/tmp/restic-cache", { recursive: true, force: true });
    await audit(auth.userId, "data-storage", "cleanup.cache", null, { thumbs });
    return json({ thumbs });
  }
  if (action === "duplicates") {
    const job = await startJob("scan.duplicates", {}, auth.userId);
    await audit(auth.userId, "data-storage", "cleanup.duplicates-scan", null, { jobId: job.id });
    return json({ jobId: job.id }, 202);
  }
  return json({ error: "Unknown action" }, 400);
}
