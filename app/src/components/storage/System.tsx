"use client";

import { useCallback, useEffect, useState } from "react";
import { api, Bar, Card, formatBytes, input, secondary, when } from "./ui";

type Sys = { cpuTempC: number | null; memory: { total: number; used: number; percent: number }; uptimeSeconds: number; load: number[]; cpus: number; appMemory: number; boot: { device: string | null; kind: string | null; checkedAt: string | null } | null };
type Entry = { id: string; at: string; who: string; area: string; action: string; target: string | null; details: Record<string, unknown> | null };

const uptime = (s: number) => { const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`; };

export function System() {
  const [sys, setSys] = useState<Sys | null>(null);
  useEffect(() => {
    const load = () => api<Sys>("/system").then(setSys).catch(() => undefined);
    load();
    const id = window.setInterval(load, 5000); // live
    return () => window.clearInterval(id);
  }, []);
  const temp = sys?.cpuTempC ?? null;

  return (
    <Card title="System" description="The Pi right now, and who changed what.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
        <Stat label="CPU temperature" value={temp === null ? "Not available" : `${temp} °C`} note={temp === null ? "Shown on the Pi" : temp >= 80 ? "Hot: it slows itself down above 80 °C" : temp >= 70 ? "Warm" : "Normal"} tone={temp !== null && temp >= 80 ? "text-danger" : temp !== null && temp >= 70 ? "text-warning" : ""} />
        <Stat label="Memory" value={sys ? `${sys.memory.percent}%` : "…"} note={sys ? `${formatBytes(sys.memory.used)} of ${formatBytes(sys.memory.total)} · dashboard ${formatBytes(sys.appMemory)}` : ""} bar={sys?.memory.percent} />
        <Stat label="Uptime" value={sys ? uptime(sys.uptimeSeconds) : "…"} note={sys ? `Load ${sys.load.join(" · ")} on ${sys.cpus} cores` : ""} />
        <Stat label="Boot disk" value={sys?.boot?.kind === "sd" ? "SD card" : sys?.boot?.kind === "nvme" ? "NVMe" : sys?.boot ? "Other" : "Unknown"} note={sys?.boot?.device ?? "The host timer reports it (DATA_STORAGE.md)"} tone={sys?.boot?.kind === "sd" ? "text-warning" : ""} />
      </div>
      {sys?.boot?.kind === "sd" && (
        <p className="mt-3 rounded-card bg-warning/10 px-3 py-2 text-sm text-warning">The Pi boots from an SD card. SD cards wear out with constant writes: keep the database and files on a USB drive or NVMe, keep backups running to Drive B, and replace the card every couple of years.</p>
      )}
      <AuditLog />
    </Card>
  );
}

function Stat({ label, value, note, tone = "", bar }: { label: string; value: string; note: string; tone?: string; bar?: number }) {
  return (
    <div className="rounded-card bg-surface-muted p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${tone}`}>{value}</p>
      {bar !== undefined && <div className="mt-2"><Bar percent={bar} tone={bar >= 95 ? "critical" : bar >= 85 ? "warning" : "ok"} /></div>}
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}

function AuditLog() {
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const [data, setData] = useState<{ entries: Entry[]; admins: { id: string; name: string }[]; actions: string[] } | null>(null);
  const [more, setMore] = useState(true);

  const load = useCallback(async (before?: string) => {
    const q = new URLSearchParams({ ...(actor ? { actor } : {}), ...(action ? { action } : {}), ...(before ? { before } : {}) });
    const d = await api<{ entries: Entry[]; admins: { id: string; name: string }[]; actions: string[] }>(`/audit?${q}`);
    setData((cur) => (before && cur ? { ...d, entries: [...cur.entries, ...d.entries] } : d));
    setMore(d.entries.length === 50);
  }, [actor, action]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="mt-6">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
        <h3 className="text-sm font-semibold">Audit log</h3>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Filter by admin" className={input} value={actor} onChange={(e) => setActor(e.target.value)}>
            <option value="">Everyone</option>
            {data?.admins.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            <option value="scheduled">Scheduled</option>
          </select>
          <select aria-label="Filter by action" className={input} value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All actions</option>
            {data?.actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>
      <div className="max-h-96 overflow-auto rounded-card border border-line">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="sticky top-0 bg-surface-muted text-left text-xs text-muted"><tr><th className="px-3 py-1.5 font-medium">When</th><th className="px-3 py-1.5 font-medium">Who</th><th className="px-3 py-1.5 font-medium">What</th><th className="px-3 py-1.5 font-medium">Details</th></tr></thead>
          <tbody>
            {data?.entries.map((e) => (
              <tr key={e.id} className="border-t border-line align-top">
                <td className="whitespace-nowrap px-3 py-1.5 text-muted">{when(e.at)}</td>
                <td className="px-3 py-1.5">{e.who}</td>
                <td className="px-3 py-1.5">{e.action}{e.target && <span className="block text-xs text-muted">{e.target}</span>}</td>
                <td className="px-3 py-1.5 text-xs text-muted">{e.details ? Object.entries(e.details).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ") : ""}</td>
              </tr>
            ))}
            {data && !data.entries.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted">Nothing recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {more && data?.entries.length ? <button type="button" className={`${secondary} mt-2`} onClick={() => load(data.entries.at(-1)!.at)}>Load older</button> : null}
    </div>
  );
}
