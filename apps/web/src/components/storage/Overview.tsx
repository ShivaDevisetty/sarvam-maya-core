"use client";

import { useEffect, useState } from "react";
import { api, Card, formatBytes, secondary } from "./ui";

type Module = { key: string; label: string; bytes: number | null; note?: string };

export function Overview() {
  const [data, setData] = useState<{ modules: Module[] } | null>(null);
  const [error, setError] = useState("");
  const load = () => api<{ modules: Module[] }>("/overview").then(setData, (e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const biggest = Math.max(1, ...(data?.modules.map((m) => m.bytes ?? 0) ?? [1]));

  return (
    <Card title="Storage overview" description="What uses space: files by shelf, and the database." action={<button type="button" className={secondary} onClick={load}>Refresh</button>}>
      {error && <p className="text-sm text-danger">{error}</p>}
      {!data && !error && <p className="text-sm text-muted">Measuring…</p>}
      {data && (
        <ul className="grid gap-x-8 gap-y-2.5 lg:grid-cols-2">
          {data.modules.map((m) => (
            <li key={m.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
              <span className="truncate">{m.label}</span>
              <span className="tabular-nums text-muted">{m.bytes === null ? "—" : formatBytes(m.bytes)}</span>
              <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                {m.bytes !== null && <div className="h-full rounded-full bg-accent2" style={{ width: `${Math.max(m.bytes ? 1 : 0, (m.bytes / biggest) * 100)}%` }} />}
              </div>
              {m.note && <span className="col-span-2 text-xs text-muted">{m.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
