import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { audit } from "@/lib/audit";
import { startJob } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { EXPORT_DIR } from "@/lib/storage/exportImport";
import { json, storageUser } from "@/lib/storage/guard";

// POST /api/storage/export { includeFiles } -> background job that builds the zip.
export async function POST(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const { includeFiles } = await request.json().catch(() => ({}));
  const job = await startJob("export", { includeFiles: includeFiles === true }, auth.userId);
  await audit(auth.userId, "data-storage", "export.run", null, { includeFiles: includeFiles === true, jobId: job.id });
  return json({ jobId: job.id }, 202);
}

// GET /api/storage/export?job=<id> -> download the finished zip (kept for a day).
export async function GET(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const id = new URL(request.url).searchParams.get("job") ?? "";
  const job = await prisma.job.findFirst({ where: { id, type: "export", status: "done" } });
  if (!job) return json({ error: "Export not found" }, 404);
  const file = path.join(EXPORT_DIR, `${job.id}.zip`);
  const info = await stat(file).catch(() => null);
  if (!info) return json({ error: "That export has expired. Run it again." }, 410);
  await audit(auth.userId, "data-storage", "export.download", null, { jobId: id });
  const name = `pi-dashboard-export-${job.createdAt.toISOString().slice(0, 10)}.zip`;
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers: { "Content-Type": "application/zip", "Content-Length": String(info.size), "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}
