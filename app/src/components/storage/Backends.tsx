"use client";

import { useEffect, useState } from "react";
import { api, Badge, Card, danger, input, primary, secondary, when } from "./ui";

type Backend = { id: string; name: string; kind: string; drive: string | null; status: string; statusNote: string | null; testedAt: string | null; credentials: string | null; fileCount: number };
type Drive = { id: string; label: string };
const KIND_LABEL: Record<string, string> = { local: "Local drive", gdrive: "Google Drive", mega: "Mega", rclone: "Other (rclone remote)" };
const SHELVES = [["PHOTO", "Photos"], ["VIDEO", "Videos"], ["DOCUMENT", "Documents"], ["ZIP", "ZIP / archives"]] as const;

export function Backends() {
  const [backends, setBackends] = useState<Backend[]>([]);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [defaults, setDefaults] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const load = async () => {
    const [b, s] = await Promise.all([api<{ backends: Backend[]; drives: Drive[] }>("/backends"), api<{ settings: { defaultBackends: Record<string, string> } }>("/settings")]);
    setBackends(b.backends); setDrives(b.drives); setDefaults(s.settings.defaultBackends ?? {});
  };
  useEffect(() => { load().catch((e) => setMessage({ text: e.message, ok: false })); }, []);

  const act = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key); setMessage(null);
    try { await fn(); if (ok) setMessage({ text: ok, ok: true }); await load(); }
    catch (e) { setMessage({ text: e instanceof Error ? e.message : "Failed", ok: false }); }
    finally { setBusy(null); }
  };
  const test = (b: Backend) => act(`test-${b.id}`, async () => { const r = await api<{ ok: boolean; note: string }>(`/backends/${b.id}`, { body: {} }); setMessage({ text: `${b.name}: ${r.note}`, ok: r.ok }); });
  const remove = (b: Backend) => { if (window.confirm(`Remove ${b.name}? Files stay where they are; only the connection is removed.`)) act(`rm-${b.id}`, () => api(`/backends/${b.id}`, { method: "DELETE" }), `${b.name} removed`); };
  const setDefault = (shelf: string, id: string) => act("defaults", async () => { const next = { ...defaults, [shelf]: id }; if (!id) delete next[shelf]; await api("/settings", { method: "PATCH", body: { defaultBackends: next } }); }, "Defaults saved. New uploads go there; existing files stay put.");

  return (
    <Card title="Storage backends" description="Where files are kept: a folder on one of the drives, or a free cloud account through rclone. Credentials are encrypted and never shown again."
      action={!adding && <button type="button" className={primary} onClick={() => setAdding(true)}>Add backend</button>}>
      {message && <p role="status" className={`mb-4 rounded-card px-3 py-2 text-sm ${message.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{message.text}</p>}
      {adding && <AddBackend drives={drives} onCancel={() => setAdding(false)} onAdded={() => { setAdding(false); load(); setMessage({ text: "Backend added. Run Test connection.", ok: true }); }} />}

      <ul className="flex flex-col gap-2.5">
        <li className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface-muted p-3.5">
          <span className="h-2.5 w-2.5 rounded-full bg-success" aria-hidden />
          <div className="min-w-0 flex-1"><p className="text-sm font-medium">Default local folder</p><p className="text-xs text-muted">Built in (STORAGE_LOCAL_PATH). Used when no default is set or a drive is unplugged.</p></div>
        </li>
        {backends.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface-muted p-3.5">
            <span className={`h-2.5 w-2.5 rounded-full ${b.status === "ok" ? "bg-success" : b.status === "error" ? "bg-danger" : "bg-gray-300"}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{b.name} <span className="font-normal text-muted">· {KIND_LABEL[b.kind] ?? b.kind}{b.drive ? ` · ${drives.find((d) => d.id === b.drive)?.label ?? b.drive}` : ""}</span></p>
              <p className="text-xs text-muted">
                {b.status === "ok" ? <Badge tone="ok">Connected</Badge> : b.status === "error" ? <Badge tone="critical">Error</Badge> : <Badge tone="muted">Not tested</Badge>}
                {b.statusNote && b.status === "error" && <span className="ml-2 text-danger">{b.statusNote}</span>}
                {b.testedAt && <span className="ml-2">tested {when(b.testedAt)}</span>}
                {b.credentials && <span className="ml-2">{b.credentials}</span>}
                <span className="ml-2">{b.fileCount} file{b.fileCount === 1 ? "" : "s"}</span>
              </p>
            </div>
            <button type="button" className={secondary} disabled={!!busy} onClick={() => test(b)}>{busy === `test-${b.id}` ? "Testing…" : "Test connection"}</button>
            <button type="button" className={danger} disabled={!!busy} onClick={() => remove(b)}>Remove</button>
          </li>
        ))}
      </ul>

      <h3 className="mb-2 mt-6 text-sm font-semibold">Default backend per file type</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SHELVES.map(([shelf, label]) => (
          <label key={shelf} className="flex flex-col gap-1 text-sm">
            <span className="text-muted">{label}</span>
            <select className={input} value={defaults[shelf] ?? ""} disabled={busy === "defaults"} onChange={(e) => setDefault(shelf, e.target.value)}>
              <option value="">Default local folder</option>
              {backends.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        ))}
      </div>
    </Card>
  );
}

function AddBackend({ drives, onCancel, onAdded }: { drives: Drive[]; onCancel: () => void; onAdded: () => void }) {
  const [kind, setKind] = useState("local");
  const [v, setV] = useState<Record<string, string>>({ drive: "b" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((cur) => ({ ...cur, [k]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await api("/backends", { body: { ...v, kind } }); onAdded(); }
    catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={save} className="mb-5 grid gap-3 rounded-card border border-accent/30 bg-accent-soft/40 p-4 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Type</span>
        <select className={input} value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(KIND_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Name</span>
        <input className={input} value={v.name ?? ""} onChange={set("name")} placeholder={kind === "local" ? "Photos on Drive B" : KIND_LABEL[kind]} required maxLength={60} />
      </label>
      {kind === "local" && (
        <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Drive</span>
          <select className={input} value={v.drive} onChange={set("drive")}>{drives.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
        </label>
      )}
      {kind === "gdrive" && (
        <>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2"><span className="text-muted">Token (on a computer with a browser run <code>rclone authorize &quot;drive&quot;</code> and paste the JSON it prints)</span>
            <textarea className={`${input} font-mono text-xs`} rows={3} value={v.token ?? ""} onChange={set("token")} required autoComplete="off" spellCheck={false} />
          </label>
          <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Folder ID (optional)</span><input className={input} value={v.rootFolderId ?? ""} onChange={set("rootFolderId")} /></label>
        </>
      )}
      {kind === "mega" && (
        <>
          <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Mega email</span><input className={input} type="email" value={v.user ?? ""} onChange={set("user")} required autoComplete="off" /></label>
          <label className="flex flex-col gap-1 text-sm"><span className="text-muted">Mega password</span><input className={input} type="password" value={v.pass ?? ""} onChange={set("pass")} required autoComplete="new-password" /></label>
        </>
      )}
      {kind === "rclone" && (
        <label className="flex flex-col gap-1 text-sm sm:col-span-2"><span className="text-muted">Remote settings (the lines from <code>rclone config show &lt;name&gt;</code>, starting with type = …)</span>
          <textarea className={`${input} font-mono text-xs`} rows={5} value={v.config ?? ""} onChange={set("config")} required autoComplete="off" spellCheck={false} placeholder={"type = pcloud\ntoken = {...}"} />
        </label>
      )}
      <p className="text-xs text-muted sm:col-span-2">{kind === "local" ? "Files go to pi-dashboard/files on that drive." : "Files go to a pi-dashboard folder in that account. Only free accounts and tools are used."}</p>
      {error && <p className="text-sm text-danger sm:col-span-2">{error}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" className={secondary} onClick={onCancel}>Cancel</button>
        <button type="submit" className={primary} disabled={busy}>{busy ? "Saving…" : "Add backend"}</button>
      </div>
    </form>
  );
}
