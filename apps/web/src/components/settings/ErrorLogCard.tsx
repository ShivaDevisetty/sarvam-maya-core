"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { dateLocale, hour12 } from "@/lib/displayState";

// Settings > System Telemetry: the built-in error log (lib/errorLog.ts), newest first. Admin only, like the section.
type ErrorRow = { id: string; source: string; kind: string; name: string; message: string; route: string | null; frame: string | null; platform: string | null; role: string | null; release: string | null; count: number; firstSeen: string; lastSeen: string };

const when = (iso: string) => new Date(iso).toLocaleString(dateLocale(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: hour12() });

export function ErrorLogCard() {
  const [rows, setRows] = useState<ErrorRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch("/api/settings/errors").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setRows(d.errors)).catch(() => setFailed(true));
  }, []);

  return (
    <div className="rounded-card bg-surface p-6 shadow-card sm:p-7">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-container text-on-container"><AppIcon name="warning" size={18} /></span>
        <div>
          <h3 className="text-base font-bold text-fg">Error log</h3>
          <p className="text-xs text-muted">Errors from the app and its pages, without amounts, secrets or personal data. Kept 30 days after they were last seen.</p>
        </div>
      </div>
      {failed ? (
        <p className="text-sm text-muted">The error log couldn&apos;t be loaded.</p>
      ) : rows === null ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">No errors in the last 30 days.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="py-3">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 break-words text-sm font-semibold text-fg">{r.name}{r.message ? `: ${r.message}` : ""}</p>
                <span className="shrink-0 rounded-full bg-container px-2.5 py-0.5 text-xs font-bold text-on-container" title="Times seen">×{r.count}</span>
              </div>
              <p className="mt-1 break-words text-xs text-muted">
                {[r.source === "server" ? "Server" : "Browser", r.kind, r.route, r.platform, r.role === "MEMBER" ? "a member" : r.role === "ADMIN" ? "the admin" : null, r.release && `release ${r.release}`].filter(Boolean).join(" · ")}
              </p>
              {r.frame && <p className="mt-0.5 break-all font-mono text-[11px] text-muted">{r.frame}</p>}
              <p className="mt-0.5 text-[11px] text-muted">Last {when(r.lastSeen)} · first {when(r.firstSeen)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
