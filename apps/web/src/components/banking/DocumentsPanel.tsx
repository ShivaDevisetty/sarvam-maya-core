"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Trash2, Upload } from "@/components/icons/lucide";
import { DOC_TYPES, type DocumentDto, type Option } from "@/lib/bankingSections";
import { MODULE_FOLDERS } from "@/lib/moduleFolders";
import { uploadFiles } from "@/lib/uploadClient";

const inputClass = "w-full rounded-card border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none focus:border-accent";
const size = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Upload and list documents. With ownerRef it shows one record's documents; without it (Documents tab) it shows all
// and offers a "belongs to" picker built from linkOptions. api/docTypes/folder default to Banking's; Fitness passes its own.
export function DocumentsPanel({ ownerRef, defaultDocType, linkOptions, api = "/api/banking/documents", docTypes = DOC_TYPES, folder = MODULE_FOLDERS.banking }: { ownerRef?: string; defaultDocType: string; linkOptions?: Option[]; api?: string; docTypes?: Option[]; folder?: string }) {
  const typeLabel = (value: string) => docTypes.find((type) => type.value === value)?.label ?? value;
  const [docs, setDocs] = useState<DocumentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [docType, setDocType] = useState(defaultDocType);
  const [title, setTitle] = useState("");
  const [docDate, setDocDate] = useState("");
  const [notes, setNotes] = useState("");
  const [link, setLink] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    const response = await fetch(`${api}${ownerRef ? `?ownerRef=${encodeURIComponent(ownerRef)}` : ""}`);
    if (response.ok) setDocs(await response.json());
    setLoading(false);
  }
  useEffect(() => { load(); }, [ownerRef]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) { setError("Choose a file"); return; }
    setUploading(true);
    setError("");
    // The file goes into Files (this module's folder) first; the document then links it.
    const up = await uploadFiles([file], { folder, shelf: "DOCUMENT" });
    if (!up.ok) { setUploading(false); setError(up.error); return; }
    const form = new FormData();
    form.set("fileId", up.files[0].id);
    form.set("docType", docType);
    form.set("title", title);
    form.set("docDate", docDate);
    form.set("notes", notes);
    const target = ownerRef ?? link;
    if (target) form.set("ownerRef", target);
    const response = await fetch(api, { method: "POST", body: form });
    setUploading(false);
    if (!response.ok) { setError((await response.json().catch(() => null))?.error ?? "Upload failed"); return; }
    setTitle(""); setDocDate(""); setNotes(""); setLink("");
    if (fileRef.current) fileRef.current.value = "";
    load();
  }

  async function remove(doc: DocumentDto) {
    if (!window.confirm(`Delete "${doc.title}"? Its file moves to Files › Trash, where you can restore it.`)) return;
    const response = await fetch(`${api}/${doc.id}`, { method: "DELETE" });
    if (response.ok) setDocs((current) => current.filter((item) => item.id !== doc.id));
  }

  const shown = typeFilter === "all" ? docs : docs.filter((doc) => doc.docType === typeFilter);
  const ownerLabel = (ref: string | null) => linkOptions?.find((option) => option.value === ref)?.label;

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={upload} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">File (PDF, image, Word, Excel, CSV, ZIP; 25 MB max)</span><input ref={fileRef} type="file" required className={inputClass} /></label>
        <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Type</span>
          <select value={docType} onChange={(event) => setDocType(event.target.value)} className={inputClass}>{docTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Title (optional)</span><input maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Defaults to the file name" className={inputClass} /></label>
        <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Document date (optional)</span><input type="date" value={docDate} onChange={(event) => setDocDate(event.target.value)} className={inputClass} /></label>
        {!ownerRef && linkOptions && (
          <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Belongs to (optional)</span>
            <select value={link} onChange={(event) => setLink(event.target.value)} className={inputClass}><option value="">General document</option>{linkOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm"><span className="text-gray-500">Notes (optional)</span><input maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} /></label>
        <div className="flex items-end gap-3">
          <button type="submit" disabled={uploading} className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 disabled:opacity-60"><Upload size={16} /> {uploading ? "Uploading..." : "Upload"}</button>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </form>

      {!ownerRef && docs.length > 0 && (
        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className={`${inputClass} md:w-64`} aria-label="Filter by type">
          <option value="all">All types</option>{docTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
      )}

      {loading ? <p className="text-sm text-gray-500">Loading documents...</p> : shown.length === 0 ? <p className="text-sm text-gray-500">No documents yet.</p> : (
        <ul className="divide-y divide-surface-muted">
          {shown.map((doc) => (
            <li key={doc.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{doc.title}</p>
                <p className="truncate text-xs text-gray-500">{[typeLabel(doc.docType), doc.docDate?.slice(0, 10), size(doc.sizeBytes), !ownerRef && ownerLabel(doc.ownerRef)].filter(Boolean).join(" · ")}</p>
                {doc.notes && <p className="truncate text-xs text-gray-500">{doc.notes}</p>}
              </div>
              <a href={`${api}/${doc.id}`} aria-label={`Download ${doc.title}`} className="rounded-lg p-2 text-gray-500 hover:bg-surface-muted hover:text-accent"><Download size={16} /></a>
              <button onClick={() => remove(doc)} aria-label={`Delete ${doc.title}`} className="rounded-lg p-2 text-gray-500 hover:bg-surface-muted hover:text-red-600"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
