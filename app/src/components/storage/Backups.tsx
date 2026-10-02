"use client";

import { useCallback, useEffect, useState } from "react";
import { api, Badge, Card, danger, formatBytes, input, JobLine, primary, secondary, useJob, when } from "./ui";

type Run = { id: string; trigger: string; by: string; status: string; startedAt: string; finishedAt: string | null; sizeBytes: number | null; totalBytes: number | null; cloud: string | null; error: string | null; pruned: boolean };
type Data = { runs: Run[]; plan: { label: string; from: string; to: string; targetConnected: boolean }[]; lastDue: string | null; timeZone: string; activeJobId: string | null };
type Settings = { backupSchedule: string; backupTime: string; backupWeekday: number; backupRetention: number; cloudBackendId: string | null };
type Backend = { id: string; name: string; kind: string };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PART_LABEL = { database: "Database and notes", vault: "Vault (staged next to Vaultwarden's data)", files: "Files" } as const;

export function Backups() {
  const [data, setData] = useState<Data | null>(null);
  const [s, setS] = useState<Settings | null>(null);
  const [remotes, setRemotes] = useState<Backend[]>([]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<Run | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(async () => {
    const [d, st, b] = await Promise.all([api<Data>("/backups"), api<{ settings: Settings }>("/settings"), api<{ backends: Backend[] }>("/backends")]);
    setData(d); setS(st.settings); setRemotes(b.backends.filter((x) => x.kind !== "local"));
    if (d.activeJobId) setJobId((cur) => cur ?? d.activeJobId);
  }, []);
  useEffect(() => { load().catch((e) => setMessage({ text: e.message, ok: false })); }, [load]);
  const job = useJob(jobId, () => load());
  const busy = job?.status === "running" || job?.status === "queued";

  const save = async (patch: Partial<Settings>) => {
    setMessage(null);
    try { const d = await api<{ settings: Settings }>("/settings", { method: "PATCH", body: patch }); setS(d.settings); setMessage({ text: "Saved", ok: true }); load(); }
    catch (e) { setMessage({ text: e instanceof Error ? e.message : "Couldn't save", ok: false }); }
  };
  const backupNow = async () => {
    setMessage(null);
    try { setJobId((await api<{ jobId: string }>("/backups", { body: {} })).jobId); }
    catch (e) { setMessage({ text: e instanceof Error ? e.message : "Couldn't start", ok: false }); }
  };

  return (
    <Card title="Backup & restore" description="The database, Vault, notes and files, copied to the other drive (restic: encrypted, only changes are stored)."
      action={<button type="button" className={primary} onClick={backupNow} disabled={busy}>{busy ? "Working…" : "Back up now"}</button>}>
      <JobLine job={job} />
      {message && <p role="status" className={`mt-3 text-sm ${message.ok ? "text-success" : "text-danger"}`}>{message.text}</p>}

      {data && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {data.plan.map((p) => (
            <li key={p.label} className="flex items-center justify-between gap-2 rounded-card bg-surface-muted px-3 py-2 text-sm">
              <span>{p.label}</span>
              <span className={`text-xs ${p.targetConnected ? "text-muted" : "text-danger"}`}>{p.from} → {p.to}{p.targetConnected ? "" : " (disconnected)"}</span>
            </li>
          ))}
        </ul>
      )}

      {s && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Schedule</span>
            <select className={input} value={s.backupSchedule} onChange={(e) => save({ backupSchedule: e.target.value })}>
              <option value="off">Off</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
            </select>
          </label>
          {s.backupSchedule === "weekly" && (
            <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Day</span>
              <select className={input} value={s.backupWeekday} onChange={(e) => save({ backupWeekday: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
            </label>
          )}
          {s.backupSchedule !== "off" && (
            <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Time ({data?.timeZone})</span>
              <input type="time" className={input} defaultValue={s.backupTime} onBlur={(e) => e.target.value !== s.backupTime && save({ backupTime: e.target.value })} />
            </label>
          )}
          <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Keep the last</span>
            <select className={input} value={s.backupRetention} onChange={(e) => save({ backupRetention: Number(e.target.value) })}>
              {[3, 5, 7, 14, 30].map((n) => <option key={n} value={n}>{n} backups</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2"><span className="text-muted">Encrypted cloud copy (database, Vault and notes only)</span>
            <select className={input} value={s.cloudBackendId ?? ""} onChange={(e) => save({ cloudBackendId: e.target.value || null })}>
              <option value="">Off</option>
              {remotes.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            {!remotes.length && <span className="text-xs text-muted">Add a Google Drive, Mega or rclone backend above to turn this on.</span>}
          </label>
        </div>
      )}

      <h3 className="mb-2 mt-6 text-sm font-semibold">History</h3>
      <div className="overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-surface-muted text-left text-xs text-muted"><tr><th className="px-3 py-2 font-medium">Date</th><th className="px-3 py-2 font-medium">Size</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 font-medium">Triggered by</th><th className="px-3 py-2" /></tr></thead>
          <tbody>
            {data?.runs.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="px-3 py-2 whitespace-nowrap">{when(r.startedAt)}</td>
                <td className="px-3 py-2 tabular-nums">{r.totalBytes !== null ? <>{formatBytes(r.totalBytes)}<span className="block text-xs text-muted">+{formatBytes(r.sizeBytes ?? 0)} new</span></> : "—"}</td>
                <td className="px-3 py-2">
                  {r.status === "done" ? <Badge tone="ok">Done</Badge> : r.status === "running" ? <Badge tone="muted">Running</Badge> : <Badge tone="critical">Failed</Badge>}
                  {r.pruned && <span className="ml-1.5 text-xs text-muted">removed by retention</span>}
                  {r.error && <span className="mt-0.5 block text-xs text-danger">{r.error}</span>}
                  {r.cloud && <span className={`mt-0.5 block text-xs ${r.cloud === "done" ? "text-muted" : "text-warning"}`}>Cloud copy: {r.cloud}</span>}
                </td>
                <td className="px-3 py-2">{r.by}</td>
                <td className="px-3 py-2 text-right">{r.status === "done" && !r.pruned && <button type="button" className={secondary} disabled={busy} onClick={() => setRestoring(r)}>Restore</button>}</td>
              </tr>
            ))}
            {data && !data.runs.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">No backups yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {restoring && <RestoreDialog run={restoring} onClose={() => setRestoring(null)} onStarted={(id) => { setRestoring(null); setJobId(id); }} />}
    </Card>
  );
}

function RestoreDialog({ run, onClose, onStarted }: { run: Run; onClose: () => void; onStarted: (jobId: string) => void }) {
  const [parts, setParts] = useState<string[]>(["database", "vault", "files"]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toggle = (p: string) => setParts((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try { onStarted((await api<{ jobId: string }>(`/backups/${run.id}/restore`, { body: { password, parts } })).jobId); }
    catch (err) { setError(err instanceof Error ? err.message : "Failed"); setPassword(""); }
    finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={go} role="dialog" aria-modal="true" aria-labelledby="restore-title" className="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-xl">
        <h2 id="restore-title" className="text-lg font-semibold">Restore the backup from {when(run.startedAt)}</h2>
        <p className="mt-2 text-sm text-muted">A backup of everything as it is now is taken first, so this can be undone. Changes made after this backup are replaced.</p>
        <fieldset className="mt-4 flex flex-col gap-2 text-sm">
          <legend className="mb-1 text-muted">What to restore</legend>
          {Object.entries(PART_LABEL).map(([p, label]) => (
            <label key={p} className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={parts.includes(p)} onChange={() => toggle(p)} />{label}</label>
          ))}
        </fieldset>
        <label className="mt-4 flex flex-col gap-1 text-sm"><span className="text-muted">Your dashboard password</span>
          <input type="password" className={input} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required autoFocus />
        </label>
        {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={danger} disabled={busy || !parts.length || !password}>{busy ? "Starting…" : "Restore"}</button>
        </div>
      </form>
    </div>
  );
}
