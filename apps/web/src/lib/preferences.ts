import { prisma } from "@/lib/prisma";
import { DASHBOARD_DEFAULTS, toDashboardPrefs, type DashboardPrefs } from "@/components/mood/prefs";
import { toNavLayout, type NavLayout } from "@/components/sidebar/navLayout";
import { toDisplayPrefs, type DisplayPrefs } from "@/lib/display";
import { toMoneyPrefs, type MoneyPrefs } from "@/lib/moneyPrefs";

// The one per-user UI preferences store: User.preferences (JSON). Each feature owns one key and validates it
// on the way in and out, so a bad or old value can never break a page. Add new features as new keys here.
type Stored = {
  dashboard?: Record<string, unknown>;
  sidebar?: NavLayout;
  display?: Record<string, unknown>;
  money?: Record<string, unknown>;
};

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

// The sidebar's groups (Settings > Preferences > Sidebar); null = the app's own arrangement.
export async function getSidebarLayout(userId: string): Promise<NavLayout | null> {
  return toNavLayout((await read(userId)).sidebar);
}

// Save a layout (cleaned by toNavLayout), or null to go back to the app's own arrangement.
export async function setSidebarLayout(userId: string, layout: NavLayout | null) {
  const prefs = await read(userId);
  if (layout) prefs.sidebar = layout; else delete prefs.sidebar;
  await write(userId, prefs);
}

// How the app shows numbers, dates and motion (lib/display.ts), for this account.
export async function getDisplayPrefs(userId: string): Promise<DisplayPrefs> {
  return toDisplayPrefs((await read(userId)).display);
}

// Merge a partial update; invalid fields in the patch are ignored rather than stored.
export async function updateDisplayPrefs(userId: string, patch: unknown): Promise<DisplayPrefs> {
  const prefs = await read(userId);
  const next = toDisplayPrefs(asObject(patch), toDisplayPrefs(prefs.display));
  await write(userId, { ...prefs, display: next });
  return next;
}

// Settings › Money preferences (primary currency, exchange rates, Edit Home layout)
export async function getMoneyPrefs(userId: string): Promise<MoneyPrefs> {
  return toMoneyPrefs((await read(userId)).money);
}

// Merge a partial update for money preferences
export async function updateMoneyPrefs(userId: string, patch: unknown): Promise<MoneyPrefs> {
  const prefs = await read(userId);
  const current = toMoneyPrefs(prefs.money);
  const next = toMoneyPrefs(asObject(patch), current);
  await write(userId, { ...prefs, money: next });
  if (patch && typeof patch === "object" && "primaryCurrency" in patch && typeof (patch as any).primaryCurrency === "string") {
    await prisma.user.update({
      where: { id: userId },
      data: { currency: next.primaryCurrency },
    });
  }
  return next;
}

export { DASHBOARD_DEFAULTS };
