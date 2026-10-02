"use client";

import { useEffect, useState } from "react";
import type { DriveStatus } from "@/lib/drives";
import { api, Badge, Bar, Card, formatBytes, secondary, when } from "./ui";

type Module = { key: string; label: string; bytes: number | null; note?: string };

export function Overview() {
  const [data, setData] = useState<{ drives: DriveStatus[]; modules: Module[] } | null>(null);
  const [error, setError] = useState("");
  const load = () => api<{ drives: DriveStatus[]; modules: Module[] }>("/overview").then(setData, (e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const biggest = Math.max(1, ...(data?.modules.map((m) => m.bytes ?? 0) ?? [1]));

  return (
    <Card title="Storage overview" description="Space on each disk, what uses it, and drive health." action={<button type="button" className={secondary} onClick={load}>Refresh</button>}>
      {error && <p className="text-sm text-danger">{error}</p>}
      {!data && !error && <p className="text-sm text-muted">Measuring…</p>}
      {data && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            {data.drives.map((d) => <DriveRow key={d.id} d={d} />)}
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold">Space by module</h3>
            <ul className="flex flex-col gap-2.5">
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
          </div>
        </div>
      )}
    </Card>
  );
}

function DriveRow({ d }: { d: DriveStatus }) {
  const smartBad = d.smart && !d.smart.ok;
  return (
    <div className={`rounded-card border p-4 ${smartBad && d.id === "a" ? "border-danger/50 bg-danger/5" : "border-line bg-surface-muted"}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{d.label}</span>
        <span className="flex flex-wrap gap-1.5">
          {d.connected ? <Badge tone="ok">Mounted</Badge> : <Badge tone="critical">Disconnected</Badge>}
          {d.connected && d.level === "warning" && <Badge tone="warning">{d.percent}% full</Badge>}
          {d.connected && d.level === "critical" && <Badge tone="critical">Critical · {d.percent}% full</Badge>}
        </span>
      </div>
      {d.connected ? (
        <>
          <Bar percent={d.percent} tone={d.level} />
          <div className="mt-1.5 flex justify-between text-xs text-muted tabular-nums">
            <span>{formatBytes(d.used)} used · {formatBytes(d.free)} free</span><span>{formatBytes(d.total)}</span>
          </div>
        </>
      ) : <p className="text-xs text-muted">Not plugged in. Jobs that need it pause until it is back.</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {d.smart ? (
          <>
            <span className={d.smart.ok ? "text-success" : "font-semibold text-danger"}>SMART: {d.smart.ok ? "passed" : "errors"}</span>
            {d.smart.temperatureC !== null && <span className="text-muted">{d.smart.temperatureC} °C</span>}
            {d.smart.checkedAt && <span className="text-muted">checked {when(d.smart.checkedAt)}</span>}
          </>
        ) : <span className="text-muted">SMART: no reading yet (the host timer writes it, see DATA_STORAGE.md)</span>}
      </div>
      {smartBad && (
        <div className="mt-2 rounded-card bg-danger/10 px-3 py-2 text-xs text-danger">
          {d.id === "a" ? "Drive A reports SMART errors. It is a salvaged drive: make sure backups to Drive B are succeeding and plan to replace it." : "This drive reports SMART errors."}
          {d.smart!.errors.length > 0 && <ul className="mt-1 list-disc pl-4">{d.smart!.errors.slice(0, 5).map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}
