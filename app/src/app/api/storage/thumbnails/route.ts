import { audit } from "@/lib/audit";
import { startJob } from "@/lib/jobs";
import { json, storageUser } from "@/lib/storage/guard";

// POST /api/storage/thumbnails -> background job that makes every missing photo thumbnail.
export async function POST() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const job = await startJob("thumbnails", {}, auth.userId);
  await audit(auth.userId, "data-storage", "thumbnails.generate");
  return json({ jobId: job.id }, 202);
}
