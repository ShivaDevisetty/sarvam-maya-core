"use client";

import { useSyncExternalStore } from "react";
import { areaOfTab, destinationOf } from "@/lib/destinations";
import type { Shortcut, Shortcuts } from "@/lib/shortcuts";

// The account's favorites and recent pages in the browser (ADR 0029): loaded once from /api/preferences/shortcuts, then
// kept in step with what the server answers. The server cleans and role-filters every list, so this only mirrors it.
let state: Shortcuts = { favorites: [], recents: [] };
let loaded = false;
const listeners = new Set<() => void>();
const set = (next: Shortcuts) => { state = next; listeners.forEach((l) => l()); };

async function send(method: string, body?: unknown) {
  try {
    const res = await fetch("/api/preferences/shortcuts", { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    if (res.ok) set(await res.json());
    return res.ok;
  } catch {
    return false; // offline: the lists stay as they were
  }
}

export function loadShortcuts() {
  if (loaded) return;
  loaded = true;
  void send("GET");
}

export function useShortcuts(): Shortcuts {
  return useSyncExternalStore((l) => { listeners.add(l); loadShortcuts(); return () => listeners.delete(l); }, () => state, () => state);
}

const TAB_NAMES: Record<string, string> = { home: "Overview", planning: "Planning & Forecasts", "all-spending": "All Spending" };
const title = (s: string) => TAB_NAMES[s] ?? s.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

// The page as a shortcut: its route with at most a tab, section or view, and a name like "Cashflow › Goals".
export function pageShortcut(pathname: string, search: URLSearchParams): Shortcut | null {
  const d = destinationOf(pathname);
  if (!d) return null;
  const key = ["tab", "section", "view"].find((k) => search.get(k) && /^[a-z0-9-]{1,32}$/.test(search.get(k)!));
  const value = key ? search.get(key)! : "";
  const route = key ? `${pathname}?${key}=${value}` : pathname;
  const sub = key ? (d.id === "budget" && key === "tab" ? `${areaOfTab(value).label.split(" ")[0]} › ${title(value)}` : title(value)) : "";
  return { route, label: sub ? `${d.label} › ${sub}` : d.label };
}

export async function toggleFavorite(page: Shortcut) {
  const has = state.favorites.some((f) => f.route === page.route);
  const favorites = has ? state.favorites.filter((f) => f.route !== page.route) : [page, ...state.favorites];
  const before = state;
  set({ ...state, favorites }); // shown at once; put back if the server refuses (O29)
  if (!(await send("PUT", { favorites }))) set(before);
  return !has;
}

let lastRecent = "";
export function recordRecent(page: Shortcut) {
  if (page.route === lastRecent || page.route.startsWith("/vault")) return; // the Vault is never a recent, even as a page
  lastRecent = page.route;
  void send("POST", { recent: page });
}

export const clearRecents = () => send("DELETE");
