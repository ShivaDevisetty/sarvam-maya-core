import { prisma } from "@/lib/prisma";
import { DASHBOARD_DEFAULTS, toDashboardPrefs, type DashboardPrefs } from "@/components/mood/prefs";

// The one per-user UI preferences store: User.preferences (JSON). Each feature owns one key and validates it
// on the way in and out, so a bad or old value can never break a page. Add new features as new keys here.
type Stored = { dashboard?: Record<string, unknown> };

const asObject = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

async function read(userId: string): Promise<Stored> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { preferences: true } });
  return asObject(user?.preferences) as Stored;
}

async function write(userId: string, next: Stored) {
  await prisma.user.update({ where: { id: userId }, data: { preferences: next as object } });
}

export async function getDashboardPrefs(userId: string): Promise<DashboardPrefs> {
  return toDashboardPrefs((await read(userId)).dashboard);
}

// Merge a partial update; invalid fields in the patch are ignored rather than stored.
export async function updateDashboardPrefs(userId: string, patch: unknown): Promise<DashboardPrefs> {
  const prefs = await read(userId);
  const current = toDashboardPrefs(prefs.dashboard);
  const next = toDashboardPrefs({ ...current, ...asObject(patch) }, current);
  await write(userId, { ...prefs, dashboard: next });
  return next;
}

export { DASHBOARD_DEFAULTS };
