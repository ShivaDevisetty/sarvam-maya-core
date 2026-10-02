import { prisma } from "@/lib/prisma";

// Background jobs: backups, restores, scans, exports run here so no request waits on them. Each job is a row in
// `jobs` (status, progress, message); pages poll GET /api/storage/jobs. Jobs run in this server process, one at a
// time per lane, so two backups never write the same drive at once. A restart marks unfinished jobs failed.
//
// ponytail: in-process queue, fine for one Pi and two admins; a separate worker only if jobs ever block requests.

export type JobContext = {
  id: string;
  params: Record<string, unknown>;
  progress: (percent: number, message?: string) => Promise<void>;
  pause: (message: string) => never; // stop without failing (e.g. a drive was unplugged)
};
export type JobHandler = (ctx: JobContext) => Promise<Record<string, unknown> | void>;

class Paused extends Error {}
// On globalThis: instrumentation.ts (where handlers register) and the route handlers (which start jobs) are
// bundled separately by Next.js, each with its own copy of this module.
const g = globalThis as { __jobHandlers?: Map<string, { run: JobHandler; lane: string }>; __jobLanes?: Map<string, Promise<unknown>> };
const handlers = (g.__jobHandlers ??= new Map());
const lanes = (g.__jobLanes ??= new Map());

export function registerJob(type: string, run: JobHandler, lane = "disk") {
  handlers.set(type, { run, lane });
}

export async function startJob(type: string, params: Record<string, unknown> = {}, startedBy: string | null = null) {
  const handler = handlers.get(type);
  if (!handler) throw new Error(`Unknown job type ${type}`);
  const job = await prisma.job.create({ data: { type, params: params as object, startedBy, message: "Waiting to start" } });
  const previous = lanes.get(handler.lane) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(() => execute(job.id, handler.run, params));
  lanes.set(handler.lane, next);
  return job;
}

async function execute(id: string, run: JobHandler, params: Record<string, unknown>) {
  await prisma.job.update({ where: { id }, data: { status: "running", startedAt: new Date(), message: "Started" } });
  let last = 0;
  const ctx: JobContext = {
    id, params,
    progress: async (percent, message) => {
      // Throttle writes: at most every 500 ms unless finished.
      if (Date.now() - last < 500 && percent < 100) return;
      last = Date.now();
      await prisma.job.update({ where: { id }, data: { progress: Math.max(0, Math.min(100, Math.round(percent))), ...(message ? { message } : {}) } });
    },
    pause: (message) => { throw new Paused(message); },
  };
  try {
    const result = await run(ctx);
    await prisma.job.update({ where: { id }, data: { status: "done", progress: 100, finishedAt: new Date(), message: "Finished", result: (result ?? undefined) as object | undefined } });
  } catch (error) {
    const paused = error instanceof Paused;
    await prisma.job.update({ where: { id }, data: { status: paused ? "paused" : "failed", finishedAt: new Date(), message: error instanceof Error ? error.message.slice(0, 500) : "Failed" } });
  }
}

// On server start: anything still "running" was cut off by a restart.
export async function failInterruptedJobs() {
  await prisma.job.updateMany({ where: { status: { in: ["running", "queued"] } }, data: { status: "failed", finishedAt: new Date(), message: "Interrupted by a restart" } });
}
