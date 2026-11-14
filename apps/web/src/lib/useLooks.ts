"use client";

import { useEffect, useState } from "react";
import { defaultLook, type Look, type LookKind } from "@/lib/looks";

// The data owner's item looks (/api/looks), fetched once per page load and shared by every LookBadge on the page; a
// save updates them all. ponytail: another device's changes show after a reload, add polling if that ever matters.
type Looks = Map<string, Look>;
const id = (kind: LookKind, key: string) => `${kind}\n${key}`;
let current: Looks = new Map();
let loading: Promise<void> | null = null;
const listeners = new Set<(looks: Looks) => void>();

function publish(next: Looks) {
  current = next;
  listeners.forEach((listener) => listener(next));
}

const fetchLooks = () => fetch("/api/looks")
  .then((res) => (res.ok ? res.json() : []))
  .then((rows: { kind: LookKind; key: string; icon: string; color: string }[]) => publish(new Map(rows.map((r) => [id(r.kind, r.key), { icon: r.icon, color: r.color }]))))
  .catch(() => { loading = null; });

// Fetches the looks again, after the server moved or removed some (renaming or deleting a To-Do list).
export function reloadLooks() { loading = fetchLooks(); return loading; }

export function useLooks() {
  const [looks, setLooks] = useState(current);
  useEffect(() => {
    listeners.add(setLooks);
    loading ??= fetchLooks();
    return () => { listeners.delete(setLooks); };
  }, []);
  return {
    lookOf: (kind: LookKind, key: string, name = key): Look => looks.get(id(kind, key)) ?? defaultLook(kind, name),
    isCustom: (kind: LookKind, key: string) => looks.has(id(kind, key)),
  };
}

// Saves a look (null = back to the default). Returns an error message, or null when saved.
export async function saveLook(kind: LookKind, key: string, look: Look | null): Promise<string | null> {
  const res = look
    ? await fetch("/api/looks", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, key, ...look }) }).catch(() => null)
    : await fetch(`/api/looks?${new URLSearchParams({ kind, key })}`, { method: "DELETE" }).catch(() => null);
  if (!res?.ok) return (await res?.json().catch(() => null))?.error ?? "Could not save. Check your connection and try again.";
  const next = new Map(current);
  if (look) next.set(id(kind, key), look); else next.delete(id(kind, key));
  publish(next);
  return null;
}
