"use client";

import { useEffect, useState } from "react";
export { formatBytes } from "@/components/files/FilePreview";

// Shared bits for Settings > Data & Storage: soft cards in the app palette, a fetch helper, and job polling.

export function Card({ title, description, action, children }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-6">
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

export function Bar({ percent, tone = "ok" }: { percent: number; tone?: "ok" | "warning" | "critical" }) {
  const color = tone === "critical" ? "bg-danger" : tone === "warning" ? "bg-warning" : "bg-accent";
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted" role="meter" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${color} transition-[width] duration-500`} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
    </div>
  );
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

export type Job = { id: string; type: string; status: "queued" | "running" | "done" | "failed" | "paused"; progress: number; message: string | null; result: Record<string, unknown> | null };

// Polls a background job every second until it finishes.
export function useJob(id: string | null, onDone?: (job: Job) => void) {
  const [job, setJob] = useState<Job | null>(null);
  useEffect(() => {
    if (!id) { setJob(null); return; }
    let stop = false;
    const tick = async () => {
      const j = await api<{ job: Job }>(`/jobs?id=${id}`).then((d) => d.job).catch(() => null);
      if (stop || !j) return;
      setJob(j);
      if (j.status === "done" || j.status === "failed" || j.status === "paused") onDone?.(j);
      else window.setTimeout(tick, 1000);
    };
    tick();
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return job;
}

export function JobLine({ job }: { job: Job | null }) {
  if (!job) return null;
  const tone = job.status === "failed" ? "text-danger" : job.status === "paused" ? "text-warning" : job.status === "done" ? "text-success" : "text-muted";
  return (
    <div className="mt-3 flex flex-col gap-1.5" aria-live="polite">
      {(job.status === "running" || job.status === "queued") && <Bar percent={job.progress} />}
      <span className={`text-xs ${tone}`}>{job.status === "running" ? `${job.progress}% · ` : ""}{job.message}</span>
    </div>
  );
}

export const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
