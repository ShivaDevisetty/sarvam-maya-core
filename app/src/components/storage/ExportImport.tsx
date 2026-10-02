"use client";

import Link from "next/link";
import { useState } from "react";
import { api, Card, formatBytes, JobLine, primary, secondary, useJob, type Job } from "./ui";

type Preview = { token: string; exportedAt: string; includeFiles: boolean; models: { model: string; inFile: number; existing: number; added: number }[] };

export function ExportImport() {
  const [includeFiles, setIncludeFiles] = useState(false);
  const [exportJob, setExportJob] = useState<string | null>(null);
  const [ready, setReady] = useState<{ id: string; size: number } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [importJob, setImportJob] = useState<string | null>(null);
  const [imported, setImported] = useState<Record<string, { added: number; skipped: number }> | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const ej = useJob(exportJob, (j: Job) => { if (j.status === "done") setReady({ id: j.id, size: Number(j.result?.size ?? 0) }); });
  const ij = useJob(importJob, (j: Job) => { if (j.status === "done") { setImported(j.result as Record<string, { added: number; skipped: number }>); setPreview(null); } });

  const startExport = async () => {
    setMessage(null); setReady(null);
    try { setExportJob((await api<{ jobId: string }>("/export", { body: { includeFiles } })).jobId); } catch (e) { setMessage({ text: e instanceof Error ? e.message : "Failed", ok: false }); }
  };
  const upload = async (file: File) => {
    setMessage(null); setPreview(null); setImported(null); setBusy(true);
    try { const form = new FormData(); form.append("file", file); setPreview(await api<Preview>("/import", { body: form })); }
    catch (e) { setMessage({ text: e instanceof Error ? e.message : "Couldn't read that file", ok: false }); }
    finally { setBusy(false); }
  };
  const apply = async () => {
    if (!preview || !window.confirm(`Add ${preview.models.reduce((n, m) => n + m.added, 0)} records from this export? Records already here are left as they are.`)) return;
    try { setImportJob((await api<{ jobId: string }>("/import", { body: { token: preview.token } })).jobId); } catch (e) { setMessage({ text: e instanceof Error ? e.message : "Failed", ok: false }); }
  };
  const running = (j: Job | null) => j?.status === "running" || j?.status === "queued";

  return (
    <div id="export">
      <Card title="Export & import" description="Everything in one zip: money and deadlines as CSV (each currency kept separate, with subtotals), notes as Markdown, the rest as JSON.">
        {message && <p role="status" className={`mb-4 rounded-card px-3 py-2 text-sm ${message.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{message.text}</p>}
        <div className="grid gap-6 lg:grid-cols-2">
          <section>
            <h3 className="mb-2 text-sm font-semibold">Export everything</h3>
            <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={includeFiles} onChange={(e) => setIncludeFiles(e.target.checked)} />Include the files themselves (photos, videos, documents: can be large)</label>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={primary} disabled={running(ej)} onClick={startExport}>{running(ej) ? "Exporting…" : "Export"}</button>
              {ready && <a className={secondary} href={`/api/storage/export?job=${ready.id}`}>Download zip ({formatBytes(ready.size)})</a>}
            </div>
            <JobLine job={ej} />
            <p className="mt-3 text-xs text-muted">The download stays available for a day. The Vault isn&apos;t in it: use <Link href="/vault?export=1" className="underline">Monthly export</Link> on the Vault page, which needs your master password and view password and is locked with the view password.</p>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Import from an export</h3>
            <label className={`${secondary} cursor-pointer`}>
              {busy ? "Reading…" : "Choose export .zip"}
              <input type="file" accept=".zip,application/zip" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            </label>
            {preview && (
              <div className="mt-3">
                <p className="text-sm">Export from {new Date(preview.exportedAt).toLocaleString()}{preview.includeFiles ? " (with files)" : " (no files: file records without their file are skipped)"}. Nothing has changed yet.</p>
                <div className="mt-2 max-h-64 overflow-y-auto rounded-card border border-line">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-muted text-left text-xs text-muted"><tr><th className="px-3 py-1.5 font-medium">Records</th><th className="px-3 py-1.5 text-right font-medium">In file</th><th className="px-3 py-1.5 text-right font-medium">Already here</th><th className="px-3 py-1.5 text-right font-medium">Will be added</th></tr></thead>
                    <tbody>{preview.models.map((m) => <tr key={m.model} className="border-t border-line"><td className="px-3 py-1.5">{m.model}</td><td className="px-3 py-1.5 text-right tabular-nums">{m.inFile}</td><td className="px-3 py-1.5 text-right tabular-nums text-muted">{m.existing}</td><td className="px-3 py-1.5 text-right font-medium tabular-nums">{m.added}</td></tr>)}</tbody>
                  </table>
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" className={primary} disabled={running(ij) || !preview.models.some((m) => m.added)} onClick={apply}>Import</button>
                  <button type="button" className={secondary} onClick={() => setPreview(null)}>Cancel</button>
                </div>
              </div>
            )}
            <JobLine job={ij} />
            {imported && <p className="mt-3 text-sm text-success">Imported: {Object.values(imported).reduce((n, r) => n + r.added, 0)} records added.</p>}
          </section>
        </div>
      </Card>
    </div>
  );
}
