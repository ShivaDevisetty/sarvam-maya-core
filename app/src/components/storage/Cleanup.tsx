"use client";

import { useCallback, useEffect, useState } from "react";
import { api, Card, danger, formatBytes, input, JobLine, secondary, useJob, when, type Job } from "./ui";

type Trashed = { id: string; fileName: string; folder: string | null; sizeBytes: number; deletedAt: string; purgeAt: string };
type Found = { id: string; fileName: string; folder: string | null; sizeBytes?: number; createdAt: string };
type Group = { size: number; files: Found[] };

export function Cleanup() {
  const [trash, setTrash] = useState<{ trashDays: number; files: Trashed[] } | null>(null);
  const [large, setLarge] = useState<Found[] | null>(null);
  const [groups, setGroups] = useState<{ groups: Group[]; wasted: number } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [jobId, setJobId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const loadTrash = useCallback(() => api<{ trashDays: number; files: Trashed[] }>("/trash").then(setTrash), []);
  useEffect(() => { loadTrash(); }, [loadTrash]);
  const job = useJob(jobId, (j: Job) => {
    if (j.status !== "done" || !j.result) return;
    const r = j.result as { groups: Group[]; wasted: number };
    setGroups(r);
    setPicked(new Set(r.groups.flatMap((g) => g.files.slice(1).map((f) => f.id)))); // keep the oldest of each group
  });

  const run = async (fn: () => Promise<string>) => {
    setMessage(null);
    try { setMessage({ text: await fn(), ok: true }); } catch (e) { setMessage({ text: e instanceof Error ? e.message : "Failed", ok: false }); }
  };
  const trashAction = (action: string, ids?: string[], confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    run(async () => {
      const { count } = await api<{ count: number }>("/trash", { body: { action, ids } });
      await loadTrash();
      if (action === "trash") { setLarge((l) => l?.filter((f) => !ids?.includes(f.id)) ?? null); setGroups((g) => g && { ...g, groups: g.groups.map((x) => ({ ...x, files: x.files.filter((f) => !ids?.includes(f.id)) })).filter((x) => x.files.length > 1) }); setPicked(new Set()); }
      return { trash: `${count} moved to the Trash`, restore: `${count} restored`, delete: `${count} deleted for good`, empty: `Trash emptied (${count})` }[action] ?? "Done";
    });
  };
  const toggle = (id: string) => setPicked((cur) => { const next = new Set(cur); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const pickedList = [...picked];

  return (
    <Card title="Cleanup" description="Free up space. Nothing is deleted without asking first; deleted files wait in the Trash.">
      {message && <p role="status" className={`mb-4 rounded-card px-3 py-2 text-sm ${message.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{message.text}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondary} onClick={() => window.confirm("Clear the cache and thumbnails? Thumbnails are made again when photos are viewed.") && run(async () => `Cleared ${(await api<{ thumbs: number }>("/cleanup", { body: { action: "cache" } })).thumbs} thumbnails and the backup cache`)}>Clear cache and thumbnails</button>
        <button type="button" className={secondary} onClick={() => run(async () => { setGroups(null); setLarge((await api<{ files: Found[] }>("/cleanup")).files); return "Largest files listed below"; })}>Find large files</button>
        <button type="button" className={secondary} disabled={job?.status === "running" || job?.status === "queued"} onClick={() => run(async () => { setLarge(null); setGroups(null); setJobId((await api<{ jobId: string }>("/cleanup", { body: { action: "duplicates" } })).jobId); return "Looking for duplicates…"; })}>Find duplicates</button>
      </div>
      <JobLine job={job} />

      {large && (
        <Results title="Largest files" empty="No files yet." picked={picked} onTrash={() => trashAction("trash", pickedList, `Move ${pickedList.length} file(s) to the Trash?`)}>
          {large.map((f) => <Pick key={f.id} f={f} size={f.sizeBytes ?? 0} checked={picked.has(f.id)} onChange={() => toggle(f.id)} />)}
        </Results>
      )}
      {groups && (
        <Results title={groups.groups.length ? `${groups.groups.length} set(s) of identical files · ${formatBytes(groups.wasted)} could be freed (the oldest copy is kept unless you change the ticks)` : "No duplicates found."} empty="" picked={picked} onTrash={() => trashAction("trash", pickedList, `Move ${pickedList.length} duplicate(s) to the Trash?`)}>
          {groups.groups.map((g, i) => (
            <li key={i} className="border-t border-line py-2 first:border-t-0">
              <ul>{g.files.map((f) => <Pick key={f.id} f={f} size={g.size} checked={picked.has(f.id)} onChange={() => toggle(f.id)} />)}</ul>
            </li>
          ))}
        </Results>
      )}

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <h3 className="text-sm font-semibold">Trash {trash && `(${trash.files.length} · ${formatBytes(trash.files.reduce((n, f) => n + f.sizeBytes, 0))})`}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-muted">Empty automatically after
            <select className={input} value={trash?.trashDays ?? 30} onChange={(e) => run(async () => { await api("/settings", { method: "PATCH", body: { trashDays: Number(e.target.value) } }); await loadTrash(); return "Saved"; })}>
              {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
            </select>
          </label>
          <button type="button" className={danger} disabled={!trash?.files.length} onClick={() => trashAction("empty", undefined, "Delete everything in the Trash for good? This can't be undone.")}>Empty trash now</button>
        </div>
      </div>
      <ul className="mt-2 max-h-80 overflow-y-auto rounded-card border border-line">
        {trash?.files.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center gap-3 border-t border-line px-3 py-2 text-sm first:border-t-0">
            <span className="min-w-0 flex-1 truncate">{f.fileName}<span className="block text-xs text-muted">{formatBytes(f.sizeBytes)} · deleted {when(f.deletedAt)} · gone after {when(f.purgeAt)}</span></span>
            <button type="button" className={secondary} onClick={() => trashAction("restore", [f.id])}>Restore</button>
            <button type="button" className={danger} onClick={() => trashAction("delete", [f.id], `Delete "${f.fileName}" for good? This can't be undone.`)}>Delete for good</button>
          </li>
        ))}
        {trash && !trash.files.length && <li className="px-3 py-6 text-center text-sm text-muted">The Trash is empty.</li>}
      </ul>
    </Card>
  );
}

function Results({ title, empty, picked, onTrash, children }: { title: string; empty: string; picked: Set<string>; onTrash: () => void; children: React.ReactNode }) {
  const has = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div className="mt-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{title}</h3>
        {has && <button type="button" className={danger} disabled={!picked.size} onClick={onTrash}>Move {picked.size || ""} selected to Trash</button>}</div>
      {has ? <ul className="max-h-96 overflow-y-auto rounded-card border border-line px-3">{children}</ul> : empty && <p className="text-sm text-muted">{empty}</p>}
    </div>
  );
}

function Pick({ f, size, checked, onChange }: { f: Found; size: number; checked: boolean; onChange: () => void }) {
  return (
    <li className="flex items-center gap-3 py-1.5 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={checked} onChange={onChange} aria-label={`Select ${f.fileName}`} />
      <span className="min-w-0 flex-1 truncate">{f.fileName}{f.folder && <span className="text-muted"> · {f.folder}</span>}</span>
      <span className="shrink-0 text-xs tabular-nums text-muted">{formatBytes(size)} · {when(f.createdAt)}</span>
    </li>
  );
}
