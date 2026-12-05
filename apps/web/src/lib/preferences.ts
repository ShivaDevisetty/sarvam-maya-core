import { prisma } from "@/lib/prisma";
import { DASHBOARD_DEFAULTS, toDashboardPrefs, type DashboardPrefs } from "@/components/mood/prefs";
import { toNavLayout, type NavLayout } from "@/components/sidebar/navLayout";
import { toDisplayPrefs, type DisplayPrefs } from "@/lib/display";
import { defaultHome, toHomeLayout, type HomeWidget } from "@/lib/homeLayout";
import { toCategoryLook, type CategoryLook } from "@/lib/categoryLook";
import { toShortcuts, withFavorite, withOrder, withRecent, type Shortcut, type Shortcuts } from "@/lib/shortcuts";

// The one per-user UI preferences store: User.preferences (JSON). Each feature owns one key and validates it
// on the way in and out, so a bad or old value can never break a page. Add new features as new keys here.
type Stored = { dashboard?: Record<string, unknown>; sidebar?: NavLayout; display?: Record<string, unknown>; home?: { v: 1 | 2; widgets: HomeWidget[] }; categoryIcons?: CategoryLook; shortcuts?: Shortcuts };

const asObject = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

async function read(userId: string): Promise<Stored> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { preferences: true } });
  return asObject(user?.preferences) as Stored;
}

// Set (or with null, remove) one key inside User.preferences in a single statement, so a save of one feature's key
// can't overwrite another saved at the same moment.
async function writeKey(userId: string, key: keyof Stored, value: unknown | null) {
  if (value === null) await prisma.$executeRaw`UPDATE "users" SET "preferences" = COALESCE("preferences", '{}'::jsonb) - ${key} WHERE "id" = ${userId}`;
  else await prisma.$executeRaw`UPDATE "users" SET "preferences" = jsonb_set(COALESCE("preferences", '{}'::jsonb), ARRAY[${key}]::text[], ${JSON.stringify(value)}::jsonb, true) WHERE "id" = ${userId}`;
}

// Change one key from what it holds now, with the account's row locked meanwhile: two changes to the same key made at the
// same moment both stay.
async function changeKey<T>(userId: string, key: keyof Stored, change: (stored: Stored) => T): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ preferences: unknown }[]>`SELECT "preferences" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;
    const next = change(asObject(rows[0]?.preferences) as Stored);
    await tx.$executeRaw`UPDATE "users" SET "preferences" = jsonb_set(COALESCE("preferences", '{}'::jsonb), ARRAY[${key}]::text[], ${JSON.stringify(next)}::jsonb, true) WHERE "id" = ${userId}`;
    return next;
  }, { maxWait: 10_000, timeout: 15_000 });
}

export async function getDashboardPrefs(userId: string): Promise<DashboardPrefs> {
  return toDashboardPrefs((await read(userId)).dashboard);
}

// Merge a partial update; invalid fields in the patch are ignored rather than stored.
export async function updateDashboardPrefs(userId: string, patch: unknown): Promise<DashboardPrefs> {
  return changeKey(userId, "dashboard", (stored) => {
    const current = toDashboardPrefs(stored.dashboard);
    return toDashboardPrefs({ ...current, ...asObject(patch) }, current);
  });
}

// The sidebar's groups (Settings > Preferences > Sidebar); null = the app's own arrangement.
export async function getSidebarLayout(userId: string): Promise<NavLayout | null> {
  return toNavLayout((await read(userId)).sidebar);
}

// Save a layout (cleaned by toNavLayout), or null to go back to the app's own arrangement.
export async function setSidebarLayout(userId: string, layout: NavLayout | null) {
  await writeKey(userId, "sidebar", layout);
}

// How the app shows numbers, dates and motion (lib/display.ts), for this account.
export async function getDisplayPrefs(userId: string): Promise<DisplayPrefs> {
  return toDisplayPrefs((await read(userId)).display);
}

// Merge a partial update; invalid fields in the patch are ignored rather than stored.
export async function updateDisplayPrefs(userId: string, patch: unknown): Promise<DisplayPrefs> {
  return changeKey(userId, "display", (stored) => toDisplayPrefs(asObject(patch), toDisplayPrefs(stored.display)));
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
  return changeKey(userId, "categoryIcons", (stored) => toCategoryLook({ ...toCategoryLook(stored.categoryIcons), ...asObject(patch) }));
}

// Favorites and recent pages (lib/shortcuts.ts, ADR 0029): cleaned and filtered by the account's role on every read and
// write, so a page the account can't open never comes back.
export async function getShortcuts(userId: string, role: string): Promise<Shortcuts> {
  return toShortcuts((await read(userId)).shortcuts, role);
}

export async function setFavorites(userId: string, role: string, favorites: unknown): Promise<Shortcuts> {
  return changeKey(userId, "shortcuts", (stored) => toShortcuts({ ...toShortcuts(stored.shortcuts, role), favorites }, role));
}

// One star tap, merged inside the account's locked row, so a list that hadn't loaded yet in the client can't overwrite
// the saved one. A full list is left as it was and answered "full".
export async function setFavorite(userId: string, role: string, page: Shortcut, on: boolean): Promise<Shortcuts | "full"> {
  let full = false;
  const next = await changeKey(userId, "shortcuts", (stored) => {
    const current = toShortcuts(stored.shortcuts, role);
    const result = withFavorite(current, page, on, role);
    full = result === "full";
    return result === "full" ? current : result;
  });
  return full ? "full" : next;
}

export async function reorderFavorites(userId: string, role: string, routes: unknown): Promise<Shortcuts> {
  return changeKey(userId, "shortcuts", (stored) => withOrder(toShortcuts(stored.shortcuts, role), routes, role));
}

export async function addRecent(userId: string, role: string, page: Shortcut): Promise<Shortcuts> {
  return changeKey(userId, "shortcuts", (stored) => withRecent(toShortcuts(stored.shortcuts, role), page, role));
}

export async function clearRecents(userId: string, role: string): Promise<Shortcuts> {
  return changeKey(userId, "shortcuts", (stored) => ({ ...toShortcuts(stored.shortcuts, role), recents: [] }));
}
