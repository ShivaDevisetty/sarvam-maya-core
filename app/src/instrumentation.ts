// Runs once when the Next.js server starts (Node runtime only): clean up jobs cut off by a restart, register the
// background job types and timed tasks, and start the scheduler.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { failInterruptedJobs } = await import("@/lib/jobs");
  const { startScheduler } = await import("@/lib/scheduler");
  await import("@/lib/storage/register"); // job handlers and scheduled tasks for Data & Storage and the Vault
  await failInterruptedJobs().catch(() => undefined); // the database may still be starting; the next boot retries
  startScheduler();
}
