// Favorites and recent pages (ADR 0029, U07, U19): per account, in User.preferences.shortcuts (lib/preferences.ts).
// Only pages are kept, never records: a route under a known destination with at most a tab, section or view in its
// query, so a Vault item, a note's id or a transaction never lands here. Read back through the account's role, so a
// page the account can no longer open (or never could) is dropped, whatever was saved.
// No "@/" imports: shortcuts.check.ts runs this under plain ts-node.
import { roleCanOpen } from "./admins";
import { destinationOf } from "./destinations";

export type Shortcut = { route: string; label: string };
export type Shortcuts = { favorites: Shortcut[]; recents: Shortcut[] };

export const MAX_FAVORITES = 12;
export const MAX_RECENTS = 8;
const QUERY_KEYS = new Set(["tab", "section", "view"]);

// A clean route, or null: a known page, an optional query of tab, section or view (short lowercase values), no hash.
export function cleanRoute(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 120 || !value.startsWith("/") || value.startsWith("//") || value.includes("#")) return null;
  const [path, query = ""] = value.split("?", 2);
  if (!/^\/[a-z0-9/-]*$/.test(path) || !destinationOf(path)) return null;
  const params = new URLSearchParams(query);
  const kept: string[] = [];
  for (const [key, val] of params) {
    if (!QUERY_KEYS.has(key) || !/^[a-z0-9-]{1,32}$/.test(val)) return null;
    kept.push(`${key}=${val}`);
  }
  return kept.length ? `${path}?${kept.join("&")}` : path;
}

const cleanLabel = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 60) : "");

export function toShortcut(value: unknown): Shortcut | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const route = cleanRoute(v.route);
  const label = cleanLabel(v.label);
  return route && label ? { route, label } : null;
}

function toList(value: unknown, max: number, role: string): Shortcut[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: Shortcut[] = [];
  for (const item of value) {
    const s = toShortcut(item);
    if (!s || seen.has(s.route) || !roleCanOpen(role, s.route)) continue;
    seen.add(s.route);
    out.push(s);
    if (out.length === max) break;
  }
  return out;
}

// What an account sees: its saved lists, cleaned and filtered by its role now.
export function toShortcuts(value: unknown, role: string): Shortcuts {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return { favorites: toList(v.favorites, MAX_FAVORITES, role), recents: toList(v.recents, MAX_RECENTS, role) };
}

// A page just opened goes first in Recent, once.
export function withRecent(current: Shortcuts, page: Shortcut, role: string): Shortcuts {
  return toShortcuts({ ...current, recents: [page, ...current.recents.filter((r) => r.route !== page.route)] }, role);
}
