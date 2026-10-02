import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";

// GET /api/storage/jobs?id=<job> -> one job's progress; without id, the 20 latest jobs.
export async function GET(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const id = new URL(request.url).searchParams.get("id");
  if (id) {
    const job = await prisma.job.findUnique({ where: { id } });
    return job ? json({ job }) : json({ error: "Job not found" }, 404);
  }
  return json({ jobs: await prisma.job.findMany({ orderBy: { createdAt: "desc" }, take: 20 }) });
}
