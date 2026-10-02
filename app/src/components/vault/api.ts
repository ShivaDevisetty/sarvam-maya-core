import type { Account } from "@/lib/vault/model";

export type Row = Account & {
  risk: { level: "High" | "Medium" | "Low"; reasons: string[]; strength: string } | null;
  checkout: { by: string; byMe: boolean; at: string } | null;
  due: boolean;
};
export type Collection = { id: string; name: string };
export type Activity = { id: string; at: string; by: string; action: string; reason: string | null; note: string | null };
export type Details = {
  account: Row;
  verified: { at: string; by: string | null } | null;
  changedBy: string | null;
  lastAccess: { at: string; by: string; action: string } | null;
  activities: Activity[];
  versions: { version: string; label: string; setAt: string; by: string | null }[];
};

// Thrown for 423 (vault locked, incl. the idle lock) so the page can return to the lock screen.
export class Locked extends Error {}

export async function vaultApi<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(`/api/vault${path}`, {
    method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
    headers: init.body !== undefined && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: init.body === undefined ? undefined : isForm ? (init.body as FormData) : JSON.stringify(init.body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 423) throw new Locked(data.error || "Vault is locked");
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export const ACTION_LABELS: Record<string, string> = {
  show: "Showed the password", copy: "Copied the password", change: "Changed the password", create: "Added the account", edit: "Edited the details",
  verify: "Verified the password", checkout: "Checked out", checkin: "Checked in", "force-checkin": "Forced a check-in", "open-file": "Opened the backup codes",
  "show-version": "Showed an old version", "copy-version": "Copied an old version", "failed-view-password": "Wrong view password",
};

export const POLICY_LABEL: Record<string, string> = { "90": "90 days", "180": "180 days", "365": "365 days", never: "Never" };
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const shortTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
export function ago(iso: string) {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`;
  return shortDate(iso);
}
