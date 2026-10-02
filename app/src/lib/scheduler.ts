// Timed work (scheduled backups, emptying the trash) started from instrumentation.ts when the server boots.
// Each task decides itself whether it is due (it reads its settings), so the tick only has to run every minute.
// One scheduler per server process; the global guard stops dev hot-reload from starting a second one.
type Task = { name: string; run: () => Promise<void> };
const tasks: Task[] = [];
let busy = false;

export function registerTask(name: string, run: () => Promise<void>) {
  if (!tasks.some((t) => t.name === name)) tasks.push({ name, run });
}

export function startScheduler(everyMs = 60_000) {
  const g = globalThis as { __piScheduler?: ReturnType<typeof setInterval> };
  if (g.__piScheduler) return;
  g.__piScheduler = setInterval(async () => {
    if (busy) return;
    busy = true;
    for (const task of tasks) {
      try { await task.run(); } catch (error) { console.error(`[scheduler] ${task.name}:`, error instanceof Error ? error.message : error); }
    }
    busy = false;
  }, everyMs);
}
