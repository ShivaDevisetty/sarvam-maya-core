import { prisma } from "@/lib/prisma";
import { DASHBOARD_DEFAULTS, toDashboardPrefs, type DashboardPrefs } from "@/components/mood/prefs";
import { toNavLayout, type NavLayout } from "@/components/sidebar/navLayout";
import { toDisplayPrefs, type DisplayPrefs } from "@/lib/display";
import { defaultHome, toHomeLayout, type HomeWidget } from "@/lib/homeLayout";
import { toSidebarSize, type SidebarSize } from "@/components/sidebar/sidebarSize";

// The one per-user UI preferences store: User.preferences (JSON). Each feature owns one key and validates it
// on the way in and out, so a bad or old value can never break a page. Add new features as new keys here.
type Stored = { dashboard?: Record<string, unknown>; sidebar?: NavLayout; display?: Record<string, unknown>; home?: { v: 1; widgets: HomeWidget[] }; sidebarSize?: SidebarSize };

const asObject = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

async function read(userId: string): Promise<Stored> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { preferences: true } });
  return asObject(user?.preferences) as Stored;
}

async function write(userId: string, next: Stored) {
  await prisma.user.update({ where: { id: userId }, data: { preferences: next as object } });
}

// Set (or with null, remove) one key inside User.preferences in a single statement, so a save of one feature's key
// can't overwrite another saved at the same moment (Home's layout and the sidebar's width, say).
async function writeKey(userId: string, key: "home" | "sidebarSize", value: unknown | null) {
  if (value === null) await prisma.$executeRaw`UPDATE "users" SET "preferences" = COALESCE("preferences", '{}'::jsonb) - ${key} WHERE "id" = ${userId}`;
  else await prisma.$executeRaw`UPDATE "users" SET "preferences" = jsonb_set(COALESCE("preferences", '{}'::jsonb), ARRAY[${key}]::text[], ${JSON.stringify(value)}::jsonb, true) WHERE "id" = ${userId}`;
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

// Home's cards (lib/homeLayout.ts): this account's layout, or its role's default; a member's never holds admin widgets.
export async function getHomeLayout(userId: string, role: string): Promise<{ widgets: HomeWidget[]; custom: boolean }> {
  const saved = toHomeLayout((await read(userId)).home, role);
  return { widgets: saved ?? defaultHome(role), custom: Boolean(saved) };
}

// Save a layout (cleaned by toHomeLayout), or null to go back to the default.
export async function setHomeLayout(userId: string, widgets: HomeWidget[] | null) {
  await writeKey(userId, "home", widgets ? { v: 1, widgets } : null);
}

// The laptop sidebar's width and fold (components/sidebar/sidebarSize.ts).
export async function setSidebarSize(userId: string, patch: unknown): Promise<SidebarSize> {
  const next = toSidebarSize({ ...toSidebarSize((await read(userId)).sidebarSize), ...asObject(patch) });
  await writeKey(userId, "sidebarSize", next);
  return next;
}

export { DASHBOARD_DEFAULTS };
