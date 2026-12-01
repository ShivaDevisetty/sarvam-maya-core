"use client";

import { useState } from "react";
import { api, Card, primary, secondary } from "./ui";
import { dateLocale, hour12 } from "@/lib/displayState";

type Preview = { exportedAt: string; includeFiles: boolean; models: { model: string; inFile: number; existing: number; added: number }[] };

// A request body on Vercel is at most 4.5 MB (Vercel answers 413 before the app sees it).
const asImportError = (e: unknown) => (e instanceof Error && /\(413\)/.test(e.message) ? "This zip is too large to upload here (4.5 MB at most). Export without files and import that." : e instanceof Error ? e.message : "Failed");

export function ExportImport() {
  const [includeFiles, setIncludeFiles] = useState(false);
  const [zip, setZip] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [imported, setImported] = useState<Record<string, { added: number; skipped: number }> | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const send = (file: File, apply: boolean) => { const form = new FormData(); form.append("file", file); return api(`/import${apply ? "?apply=1" : ""}`, { body: form }); };
  const upload = async (file: File) => {
    setMessage(null); setPreview(null); setImported(null); setBusy(true);
    try { setPreview((await send(file, false)) as unknown as Preview); setZip(file); }
    catch (e) { setMessage({ text: asImportError(e), ok: false }); }
    finally { setBusy(false); }
  };
  const apply = async () => {
    if (!preview || !zip || !window.confirm(`Add ${preview.models.reduce((n, m) => n + m.added, 0)} records from this export? Records already here are left as they are.`)) return;
    setBusy(true);
    try { setImported(((await send(zip, true)) as { result: Record<string, { added: number; skipped: number }> }).result); setPreview(null); setZip(null); }
    catch (e) { setMessage({ text: asImportError(e), ok: false }); }
    finally { setBusy(false); }
  };

  return (
    <div id="export">
      <Card title="Export & import" description="Everything in one zip: money and deadlines as CSV (each currency kept separate, with subtotals), notes as Markdown, the rest as JSON.">
        {message && <p role="status" className={`mb-4 rounded-card px-3 py-2 text-sm ${message.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{message.text}</p>}
        <div className="grid gap-6 lg:grid-cols-2">
          <section>
            <h3 className="mb-2 text-sm font-semibold">Export everything</h3>
            <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={includeFiles} onChange={(e) => setIncludeFiles(e.target.checked)} />Include the files themselves (photos, videos, documents: can be large)</label>
            <a className={primary} href={`/api/storage/export${includeFiles ? "?files=1" : ""}`}>Download export</a>
            <p className="mt-3 text-xs text-muted">The zip is built while it downloads and holds your own records only, never another account&apos;s. Passwords and credentials aren&apos;t in it: they are secured in the native Vault module (/vault), which has its own 1-click encrypted backup export.</p>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Import from an export</h3>
            <label className={`${secondary} cursor-pointer`}>
              {busy ? "Working…" : "Choose export .zip"}
              <input type="file" accept=".zip,application/zip" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            </label>
            {preview && (
              <div className="mt-3">
                <p className="text-sm">Export from {new Date(preview.exportedAt).toLocaleString(dateLocale(), { hour12: hour12() })}{preview.includeFiles ? " (with files)" : " (no files: file records without their file are skipped)"}. Nothing has changed yet.</p>
                {!preview.models.length && <p className="mt-2 text-sm">There is nothing in this zip to add. An export from before December 2026 can only be imported by the same account that made it.</p>}
                <div className="mt-2 max-h-64 overflow-y-auto rounded-card border border-line">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-muted text-left text-xs text-muted"><tr><th className="px-3 py-1.5 font-medium">Records</th><th className="px-3 py-1.5 text-right font-medium">In file</th><th className="px-3 py-1.5 text-right font-medium">Already here</th><th className="px-3 py-1.5 text-right font-medium">Will be added</th></tr></thead>
                    <tbody>{preview.models.map((m) => <tr key={m.model} className="border-t border-line"><td className="px-3 py-1.5">{m.model}</td><td className="px-3 py-1.5 text-right tabular-nums">{m.inFile}</td><td className="px-3 py-1.5 text-right tabular-nums text-muted">{m.existing}</td><td className="px-3 py-1.5 text-right font-medium tabular-nums">{m.added}</td></tr>)}</tbody>
                  </table>
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" className={primary} disabled={busy || !preview.models.some((m) => m.added)} onClick={apply}>Import</button>
                  <button type="button" className={secondary} onClick={() => { setPreview(null); setZip(null); }}>Cancel</button>
                </div>
              </div>
            )}
            {imported && <p className="mt-3 text-sm text-success">Imported: {Object.values(imported).reduce((n, r) => n + r.added, 0)} records added.</p>}
          </section>
        </div>
      </Card>
    </div>
  );
}
