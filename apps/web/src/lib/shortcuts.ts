// Favorites and recent pages (ADR 0029, U07, U19): per account, in User.preferences.shortcuts (lib/preferences.ts).
// Only pages are kept, never records: a destination's own route (not a sub-path, which can carry an id) with at most a
// tab, section or view made of letters and hyphens (an id always has digits), so a Vault item, a note or a transaction
// never lands here; the Vault is never a recent at all. Read back through the account's role, so a page the account can
// no longer open (or never could) is dropped, whatever was saved.
// No "@/" imports: shortcuts.check.ts runs this under plain ts-node.
import { roleCanOpen } from "./admins";
import { DESTINATIONS } from "./destinations";

export type Shortcut = { route: string; label: string };
export type Shortcuts = { favorites: Shortcut[]; recents: Shortcut[] };

export const MAX_FAVORITES = 12;
export const MAX_RECENTS = 8;
const QUERY_KEYS = new Set(["tab", "section", "view"]);
const ROUTES = new Set(DESTINATIONS.map((d) => d.route));

// A clean route, or null: exactly a destination's route, an optional query of tab, section or view (lowercase letters
// and hyphens, at most 24), no hash.
export function cleanRoute(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 120 || value.includes("#")) return null;
  const [path, query = ""] = value.split("?", 2);
  if (!ROUTES.has(path)) return null;
  const kept: string[] = [];
  for (const [key, val] of new URLSearchParams(query)) {
    if (!QUERY_KEYS.has(key) || !/^[a-z][a-z-]{0,23}$/.test(val) || kept.length) return null;
    kept.push(`${key}=${val}`);
  }
  return kept.length ? `${path}?${kept[0]}` : path;
}

const cleanLabel = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 60) : "");

export function toShortcut(value: unknown): Shortcut | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const route = cleanRoute(v.route);
  const label = cleanLabel(v.label);
  return route && label ? { route, label } : null;
}

const isVault = (route: string) => route === "/vault" || route.startsWith("/vault?");

function toList(value: unknown, max: number, role: string, recents = false): Shortcut[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: Shortcut[] = [];
  for (const item of value) {
    const s = toShortcut(item);
    if (!s || seen.has(s.route) || !roleCanOpen(role, s.route) || (recents && isVault(s.route))) continue;
    seen.add(s.route);
    out.push(s);
    if (out.length === max) break;
  }
  return out;
}

// What an account sees: its saved lists, cleaned and filtered by its role now.
export function toShortcuts(value: unknown, role: string): Shortcuts {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return { favorites: toList(v.favorites, MAX_FAVORITES, role), recents: toList(v.recents, MAX_RECENTS, role, true) };
}

// A page just opened goes first in Recent, once.
export function withRecent(current: Shortcuts, page: Shortcut, role: string): Shortcuts {
  return toShortcuts({ ...current, recents: [page, ...current.recents.filter((r) => r.route !== page.route)] }, role);
}

// One star tap: add the page (first) or take it out. Adding to a full list is refused, never a silent drop of the oldest.
// O27: a new order for Favorites, merged with what's stored now: the routes named come in that order, and any favorite
// the request doesn't name (starred on another device meanwhile) stays, ahead of them as the newest. A route that's no
// longer a favorite is ignored, so a reorder never adds or drops one. At most MAX_FAVORITES routes are read.
export function withOrder(current: Shortcuts, routes: unknown, role: string): Shortcuts {
  const order = Array.isArray(routes) ? routes.filter((r): r is string => typeof r === "string").slice(0, MAX_FAVORITES) : [];
  const named = order.map((r) => current.favorites.find((f) => f.route === r)).filter((f): f is Shortcut => !!f);
  const unnamed = current.favorites.filter((f) => !order.includes(f.route));
  return toShortcuts({ ...current, favorites: [...unnamed, ...named] }, role);
}

export function withFavorite(current: Shortcuts, page: Shortcut, on: boolean, role: string): Shortcuts | "full" {
  const rest = current.favorites.filter((f) => f.route !== page.route);
  if (on && rest.length >= MAX_FAVORITES) return "full";
  return toShortcuts({ ...current, favorites: on ? [page, ...rest] : rest }, role);
}
