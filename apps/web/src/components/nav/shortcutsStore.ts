"use client";

import { useSyncExternalStore } from "react";
import { areaOfTab, destinationOf } from "@/lib/destinations";
import type { Shortcut, Shortcuts } from "@/lib/shortcuts";

// The account's favorites and recent pages in the browser (ADR 0029): loaded from /api/preferences/shortcuts and kept in
// step with what the server answers. The server merges each change inside the account's locked row and cleans and
// role-filters every list, so this only mirrors it; a reply to an older request never overwrites a newer one.
let state: Shortcuts = { favorites: [], recents: [] };
let loaded: "no" | "loading" | "yes" = "no";
let seq = 0;
const listeners = new Set<() => void>();
const set = (next: Shortcuts) => { state = next; listeners.forEach((l) => l()); };

async function send(method: string, body?: unknown): Promise<number> {
  const mine = ++seq;
  try {
    const res = await fetch("/api/preferences/shortcuts", { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    if (res.ok) {
      const next = (await res.json()) as Shortcuts;
      if (mine === seq) set(next);
      loaded = "yes";
    }
    return res.status;
  } catch {
    return 0; // offline: the lists stay as they were
  }
}

export function loadShortcuts() {
  if (loaded !== "no") return;
  loaded = "loading";
  void send("GET").then((status) => { if (status !== 200) loaded = "no"; }); // a failed load is tried again next time
}

export function useShortcuts(): Shortcuts {
  return useSyncExternalStore((l) => { listeners.add(l); loadShortcuts(); return () => listeners.delete(l); }, () => state, () => state);
}

const TAB_NAMES: Record<string, string> = { home: "Overview", planning: "Planning & Forecasts", "all-spending": "All Spending" };
const title = (s: string) => TAB_NAMES[s] ?? s.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

// The page as a shortcut: its destination's route with at most a tab, section or view, named like "Cashflow ›
// Planning › Goals". The same rules as the server's cleanRoute: no sub-paths, letters and hyphens only.
export function pageShortcut(pathname: string, search: URLSearchParams): Shortcut | null {
  const d = destinationOf(pathname);
  if (!d) return null;
  const key = ["tab", "section", "view"].find((k) => /^[a-z][a-z-]{0,23}$/.test(search.get(k) ?? ""));
  const value = key ? search.get(key)! : "";
  const route = key ? `${d.route}?${key}=${value}` : d.route;
  const sub = key ? (d.id === "budget" && key === "tab" ? `${areaOfTab(value).label.split(" ")[0]} › ${title(value)}` : title(value)) : "";
  return { route, label: sub ? `${d.label} › ${sub}` : d.label };
}

// One star tap, merged on the server (a list that hadn't loaded yet can't overwrite the saved one). Shown at once, then
// put back if the server refuses; "full" when Favorites already holds twelve pages.
export async function toggleFavorite(page: Shortcut): Promise<"on" | "off" | "full" | "failed"> {
  const on = !state.favorites.some((f) => f.route === page.route);
  const before = state;
  set({ ...state, favorites: on ? [page, ...state.favorites] : state.favorites.filter((f) => f.route !== page.route) });
  const status = await send("POST", { favorite: page, on });
  if (status === 200) return on ? "on" : "off";
  if (state.favorites !== before.favorites) set({ ...state, favorites: before.favorites });
  return status === 409 ? "full" : "failed";
}

// O27: a new order for Favorites. Shown at once; only the order is sent (the server merges it with what's stored, so a
// favorite starred elsewhere meanwhile stays), and a refusal or no connection puts the old order back.
export async function reorderFavorites(order: Shortcut[]): Promise<boolean> {
  const before = state.favorites;
  set({ ...state, favorites: order });
  const status = await send("POST", { order: order.map((f) => f.route) });
  if (status === 200) return true;
  if (state.favorites === order) set({ ...state, favorites: before });
  return false;
}

// A page counts as visited once it has stayed open 1.5 s, so flicking through tabs writes nothing (one write per real
// visit, not per click). Leaving for a page that isn't a destination cancels it; a failed write is tried again.
let lastRecent = "";
let pending: ReturnType<typeof setTimeout> | undefined;
export function recordRecent(page: Shortcut | null) {
  clearTimeout(pending);
  if (!page || page.route === lastRecent || page.route === "/vault" || page.route.startsWith("/vault?")) return; // never the Vault
  pending = setTimeout(() => { void send("POST", { recent: page }).then((status) => { if (status === 200) lastRecent = page.route; }); }, 1500);
}

export const clearRecents = () => { lastRecent = ""; return send("DELETE"); };
