import { prisma } from "@/lib/prisma";
import { GLOBAL_NEW_GROUPS_PER_HOUR, MAX_GROUPS, PER_IP_NEW_GROUPS, RATE_WINDOW_MS, REPEAT_QUIET_MS, type ErrorEntry } from "@/lib/errorLog";

// Writes one error to the log (lib/errorLog.ts): a known error only counts again (at most once per REPEAT_QUIET_MS),
// and a new one is refused once its address or the whole site has started too many groups; a full log drops its
// least recently seen groups to make room. Returns false when refused.
export async function recordError(entry: ErrorEntry, ipHash: string | null): Promise<boolean> {
  const now = new Date();
  const known = await prisma.errorLog.findUnique({ where: { fingerprint: entry.fingerprint }, select: { lastSeen: true } });
  if (known) {
    if (now.getTime() - known.lastSeen.getTime() >= REPEAT_QUIET_MS) {
      await prisma.errorLog.update({ where: { fingerprint: entry.fingerprint }, data: { count: { increment: 1 }, lastSeen: now, release: entry.release } });
    }
    return true;
  }
  const [byIp, lastHour, all] = await Promise.all([
    ipHash ? prisma.errorLog.count({ where: { ipHash, firstSeen: { gte: new Date(now.getTime() - RATE_WINDOW_MS) } } }) : Promise.resolve(0),
    prisma.errorLog.count({ where: { firstSeen: { gte: new Date(now.getTime() - 3_600_000) } } }),
    prisma.errorLog.count(),
  ]);
  if (byIp >= PER_IP_NEW_GROUPS || lastHour >= GLOBAL_NEW_GROUPS_PER_HOUR) return false;
  // A full log makes room by dropping its least recently seen groups, so a flood can't stop new errors being kept
  // (the limits above still bound how fast it churns), and the table never grows past MAX_GROUPS.
  if (all >= MAX_GROUPS) {
    const oldest = await prisma.errorLog.findMany({ orderBy: { lastSeen: "asc" }, take: all - MAX_GROUPS + 1, select: { id: true } });
    await prisma.errorLog.deleteMany({ where: { id: { in: oldest.map((r) => r.id) } } });
  }
  // Two reports of the same new error at once: the unique fingerprint keeps one row, and the other only counts.
  await prisma.errorLog.upsert({
    where: { fingerprint: entry.fingerprint },
    create: { ...entry, ipHash },
    update: { count: { increment: 1 }, lastSeen: now },
  });
  return true;
}
