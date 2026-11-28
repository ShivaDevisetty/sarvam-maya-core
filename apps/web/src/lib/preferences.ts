import { prisma } from "@/lib/prisma";
import { DASHBOARD_DEFAULTS, toDashboardPrefs, type DashboardPrefs } from "@/components/mood/prefs";
import { toNavLayout, type NavLayout } from "@/components/sidebar/navLayout";
import { toDisplayPrefs, type DisplayPrefs } from "@/lib/display";
import { defaultHome, toHomeLayout, type HomeWidget } from "@/lib/homeLayout";
import { toCategoryLook, type CategoryLook } from "@/lib/categoryLook";

// The one per-user UI preferences store: User.preferences (JSON). Each feature owns one key and validates it
// on the way in and out, so a bad or old value can never break a page. Add new features as new keys here.
type Stored = { dashboard?: Record<string, unknown>; sidebar?: NavLayout; display?: Record<string, unknown>; home?: { v: 1 | 2; widgets: HomeWidget[] }; categoryIcons?: CategoryLook };

const asObject = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

async function read(userId: string): Promise<Stored> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { preferences: true } });
  return asObject(user?.preferences) as Stored;
}

async function write(userId: string, next: Stored) {
  await prisma.user.update({ where: { id: userId }, data: { preferences: next as object } });
}

// Set (or with null, remove) one key inside User.preferences in a single statement, so a save of one feature's key
// can't overwrite another saved at the same moment.
async function writeKey(userId: string, key: "home" | "categoryIcons", value: unknown | null) {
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
  // v 2 since the 2026-11-21 Home: a layout saved before it is set aside once, so every account opens the new
  // arrangement; Customize works as before from there.
  const home = (await read(userId)).home;
  const saved = home?.v === 2 ? toHomeLayout(home, role) : null;
  return { widgets: saved ?? defaultHome(role), custom: Boolean(saved) };
}

// Save a layout (cleaned by toHomeLayout), or null to go back to the default.
export async function setHomeLayout(userId: string, widgets: HomeWidget[] | null) {
  await writeKey(userId, "home", widgets ? { v: 2, widgets } : null);
}

export { DASHBOARD_DEFAULTS };

// How category pictures look (lib/categoryLook.ts): the artwork pack and background shape, for this account.
export async function getCategoryLook(userId: string): Promise<CategoryLook> {
  return toCategoryLook((await read(userId)).categoryIcons);
}

// Merge a partial update ({ pack?, shape? }); unknown values become the default rather than being stored.
export async function updateCategoryLook(userId: string, patch: unknown): Promise<CategoryLook> {
  const next = toCategoryLook({ ...(await getCategoryLook(userId)), ...asObject(patch) });
  await writeKey(userId, "categoryIcons", next);
  return next;
}
