"use client";

import { dateLocale, hour12 } from "@/lib/displayState";
import { useInSettingsPanel } from "@/components/settings/MacControls";
export { formatBytes } from "@/components/files/FilePreview";

// Shared bits for Settings > Data & Storage: soft cards in the app palette and a fetch helper.

export function Card({ title, description, action, children }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  // Inside Settings' panel: an accent heading over flush content, like every other Settings section.
  if (useInSettingsPanel()) {
    return (
      <section className="px-5 pb-2 pt-4 sm:px-10">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div><h3 className="text-sm font-bold text-accent">{title}</h3>{description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}</div>
          {action}
        </div>
        {children}
      </section>
    );
  }
  return (
    <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{title}</h2>{description && <p className="mt-1 text-sm text-muted">{description}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Badge({ tone, children }: { tone: "ok" | "warning" | "critical" | "muted"; children: React.ReactNode }) {
  const cls = { ok: "bg-success/12 text-success", warning: "bg-warning/15 text-warning", critical: "bg-danger/12 text-danger", muted: "bg-surface-muted text-muted" }[tone];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}

export const button = "inline-flex items-center justify-center gap-2 rounded-card px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";
export const primary = `${button} bg-accent text-on-accent hover:bg-accent-hover`;
export const secondary = `${button} border border-line bg-surface-muted hover:bg-accent-soft`;
export const danger = `${button} border border-danger/40 text-danger hover:bg-danger/10`;
export const input = "rounded-card border border-line bg-surface-muted px-3 py-2 text-sm outline-none focus:border-accent";

export async function api<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(`/api/storage${path}`, {
    method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
    headers: init.body !== undefined && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: init.body === undefined ? undefined : isForm ? (init.body as FormData) : JSON.stringify(init.body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export const when = (iso: string) => new Date(iso).toLocaleString(dateLocale(), { hour12: hour12(),  dateStyle: "medium", timeStyle: "short" });
