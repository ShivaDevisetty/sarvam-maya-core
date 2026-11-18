"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { FILE_KINDS, KIND_ACCEPT, mismatch, type FileKind } from "@/lib/fileKinds";
import { UploadProgress, type UploadJob } from "@/components/files/UploadProgress";
import { FolderIcon } from "@/components/files/FolderIcon";
import { PhotoIcon } from "@/components/files/PhotoIcon";
import { VideoIcon } from "@/components/files/VideoIcon";
import { ZipIcon } from "@/components/files/ZipIcon";
import { RecordsIcon } from "@/components/files/RecordsIcon";
import { ModuleIcon } from "@/components/icons/ModuleIcon";
import { AppIcon } from "@/components/icons/AppIcon";
import { RECORDS, isRecord, recordsHref } from "@/lib/moduleFolders";
import { AddButton } from "@/components/files/FxButtons";
import { CategoryView } from "@/components/files/CategoryView";
import { FilesTabs } from "@/components/files/FilesTabs";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatBytes, type StoredFile } from "@/components/files/FilePreview";
import { uploadFiles } from "@/lib/uploadClient";

const SHELVES: { key: FileKind; label: string; description: string }[] = [
  { key: "PHOTO", label: "Photos", description: "Images and memories" },
  { key: "VIDEO", label: "Videos", description: "Clips and recordings" },
  { key: "DOCUMENT", label: "Documents", description: "Every document type" },
  { key: "ZIP", label: "Zips", description: "ZIP and other compressed files" },
];
// The shelves' tiles: scheme tints, in the canvas order (photos, videos, documents, zips).
const SHELF_TINT: Record<FileKind, string> = { PHOTO: "bg-tint-lilac", VIDEO: "bg-tint-peach", DOCUMENT: "bg-tint-yellow", ZIP: "bg-tint-mint" };
// The storage bar and its legend, in the tiles' tints (Records in the scheme's container colour).
const BAR: [FileKind | "RECORDS", string, string][] = [...SHELVES.map((s) => [s.key, SHELF_TINT[s.key], s.label] as [FileKind, string, string]), ["RECORDS", "bg-container", "Records"]];
const toKind = (value: string | null) => (value && FILE_KINDS.includes(value as FileKind) ? (value as FileKind) : null);

export default function FilesPage() {
  const router = useRouter();
  const params = useSearchParams();
  // /files?cat=PHOTO opens a category (?shelf= is the older name for the same thing).
  const openKind = toKind(params.get("cat") ?? params.get("shelf"));
  // ...&folder=Identity%20%26%20Legal opens a folder inside the shelf (null = the shelf's own files).
  const openFolder = params.get("folder") || null;
  // /files?records=My%20IDs opens a Records folder (the files a module keeps).
  const openRecord = RECORDS.find((r) => r.folder === params.get("records")) ?? null;
  // /files?view=records: the Records tab (the module folders only).
  const recordsTab = params.get("view") === "records";
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [job, setJob] = useState<UploadJob | null>(null);
  const pickers = useRef<Partial<Record<FileKind, HTMLInputElement | null>>>({});

  async function loadFiles() {
    const response = await fetch("/api/files");
    if (response.ok) setFiles(await response.json());
  }
  useEffect(() => { loadFiles(); }, []);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 5000); return () => window.clearTimeout(t); }, [toast]);

  // Upload into one category, shown in the data-packets popup. Files of the wrong type are left out and listed.
  async function upload(incoming: File[], kind: FileKind, folder: string | null = null) {
    const wrong = incoming.map((file) => mismatch(file.name, file.type, kind)).filter(Boolean) as string[];
    const fits = incoming.filter((file) => !mismatch(file.name, file.type, kind));
    const preview = kind === "PHOTO" && fits[0] ? URL.createObjectURL(fits[0]) : undefined;
    const base: UploadJob = { id: Date.now(), kind, names: fits.map((f) => f.name), preview, progress: 0, state: "uploading", skipped: wrong };
    if (!fits.length) { setJob({ ...base, names: incoming.map((f) => f.name), state: "error", message: "Nothing was added.", skipped: wrong }); return; }
    setJob(base);
    setBusy(true);
    const result = await uploadFiles(fits, { category: kind, folder }, (progress) => setJob((current) => (current && current.id === base.id ? { ...current, progress } : current)));
    setBusy(false);
    setJob((current) => (current && current.id === base.id ? { ...current, progress: result.ok ? 1 : current.progress, state: result.ok ? "done" : "error", message: result.ok ? "Upload failed" : result.error } : current));
    if (result.ok) await loadFiles();
  }
  function closeJob() { setJob((current) => { if (current?.preview) URL.revokeObjectURL(current.preview); return null; }); }

  async function duplicate(ids: string[]) {
    const results = await Promise.all(ids.map((id) => fetch(`/api/files/${id}/duplicate`, { method: "POST" }).then((r) => r.ok).catch(() => false)));
    const failed = results.filter((ok) => !ok).length;
    setToast(failed ? { text: `${failed} ${failed === 1 ? "file" : "files"} couldn't be duplicated.`, ok: false } : { text: ids.length === 1 ? "Duplicated." : `${ids.length} files duplicated.`, ok: true });
    await loadFiles();
  }

  async function hide(ids: string[], hidden: boolean) {
    const results = await Promise.all(ids.map((id) => fetch(`/api/files/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hidden }) }).then((r) => r.ok).catch(() => false)));
    const failed = results.filter((ok) => !ok).length;
    setToast(failed ? { text: `${failed} ${failed === 1 ? "file" : "files"} couldn't be changed.`, ok: false } : { text: hidden ? `Hidden. Turn on View › Show › Hidden items to see ${ids.length === 1 ? "it" : "them"}.` : "Unhidden.", ok: true });
    await loadFiles();
  }

  async function remove(ids: string[]) {
    const results = await Promise.all(ids.map((id) => fetch(`/api/files/${id}`, { method: "DELETE" }).then((r) => r.ok).catch(() => false)));
    const failed = results.filter((ok) => !ok).length;
    if (failed) setToast({ text: `${failed} ${failed === 1 ? "file" : "files"} couldn't be deleted.`, ok: false });
    await loadFiles();
  }

  const records = useMemo(() => files.filter(isRecord), [files]);
  const byKind = useMemo(() => Object.fromEntries(FILE_KINDS.map((k) => [k, files.filter((f) => f.category === k && !isRecord(f))])) as Record<FileKind, StoredFile[]>, [files]);
  // Folders inside the open shelf, with how many files each holds.
  const folders = useMemo(() => {
    if (!openKind) return [];
    const counts = new Map<string, number>();
    for (const f of byKind[openKind]) if (f.folder) counts.set(f.folder, (counts.get(f.folder) ?? 0) + 1);
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
  }, [byKind, openKind]);
  const bytes = (k: FileKind | "RECORDS") => (k === "RECORDS" ? records : byKind[k]).reduce((sum, f) => sum + f.sizeBytes, 0);
  const totalBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);

  return (
    <div className="min-h-screen">
      <div>
        {openRecord ? (
          <CategoryView kind="DOCUMENT" record={openRecord} folder={openRecord.folder} files={records.filter((f) => f.folder === openRecord.folder)} busy={busy} onUpload={() => undefined} onDelete={remove} onDuplicate={duplicate} onHide={hide} />
        ) : openKind ? (
          <CategoryView kind={openKind} folder={openFolder} folders={folders} files={byKind[openKind].filter((f) => (f.folder ?? null) === openFolder)} busy={busy} onUpload={(list, kind) => upload(list, kind, openFolder)} onDelete={remove} onDuplicate={duplicate} onHide={hide} />
        ) : (
          <>
            <PageHeader title="Files" />
            <div className="mx-auto flex max-w-7xl flex-col gap-5 p-5 sm:p-8">
            <FilesTabs value={recordsTab ? "records" : "all"} />
            {!recordsTab && <>
            {/* Storage breakdown bar */}
            <div className="rounded-card bg-surface p-4 shadow-card">
              <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <span className="text-sm font-bold">Storage used</span>
                <p className="text-xs tabular-nums text-muted">
                  <strong className="font-semibold text-fg">{formatBytes(totalBytes)}</strong> used across {files.length} items
                </p>
              </div>
              <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-surface-muted">
                {totalBytes > 0 ? (
                  BAR
                    .filter(([k]) => bytes(k) > 0)
                    .map(([k, color, name]) => <div key={k} style={{ width: `${(bytes(k) / totalBytes) * 100}%` }} className={`${color} transition-all`} title={`${name}: ${formatBytes(bytes(k))}`} />)
                ) : <div className="w-full bg-surface-muted" />}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                {BAR.map(([k, color, name]) => (
                  <span key={k} className="flex items-center gap-1.5 font-medium text-muted"><span className={`h-2.5 w-2.5 rounded-full ring-1 ring-line ${color}`} />{name} ({formatBytes(bytes(k))})</span>
                ))}
              </div>
            </div>

            {/* The four shelves: click to open, + Add to upload straight into one */}
            {/* The four shelves as tinted tiles, two across on a phone */}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {SHELVES.map((item) => (
                <div key={item.key} className={`group relative overflow-hidden rounded-card p-4 shadow-card sm:p-5 ${SHELF_TINT[item.key]}`}>
                  <button type="button" onClick={() => router.push(`/files?cat=${item.key}`)} aria-label={`Open ${item.label}`} className="absolute inset-0 z-0 rounded-card" />
                  <div className="pointer-events-none relative flex items-start justify-between">
                    <div className="flex h-12 w-12 items-center justify-center">
                      {item.key === "DOCUMENT" && <FolderIcon iconOnly size="xs" />}
                      {item.key === "PHOTO" && <PhotoIcon iconOnly size="xs" />}
                      {item.key === "VIDEO" && <VideoIcon iconOnly size="xs" />}
                      {item.key === "ZIP" && <ZipIcon iconOnly size="xs" />}
                    </div>
                    <span className="text-2xl font-bold text-fg">{byKind[item.key].length}</span>
                  </div>
                  <div className="relative mt-4 flex items-end justify-between gap-2 max-sm:flex-col max-sm:items-start">
                    <div className="pointer-events-none min-w-0">
                      <p className="font-semibold">{item.label}</p>
                      <p className="mt-1 text-xs text-muted max-sm:hidden">{item.description}</p>
                    </div>
                    <AddButton title={`Add ${item.label.toLowerCase()}`} className="relative z-10" onClick={(event) => { event.stopPropagation(); pickers.current[item.key]?.click(); }} />
                  </div>
                  <input ref={(el) => { pickers.current[item.key] = el; }} type="file" multiple accept={KIND_ACCEPT[item.key]} className="hidden"
                    onChange={(event) => { if (event.target.files?.length) upload(Array.from(event.target.files), item.key); event.target.value = ""; }} />
                </div>
              ))}
            </div>

            </>}

            {/* Records: the files modules keep (IDs, health reports, statements, logos), one folder per module */}
            <section aria-labelledby="records-title" className="group">
              <div className="mb-3 flex items-center gap-3">
                <RecordsIcon size={46} />
                <div>
                  <h2 id="records-title" className="text-xl font-bold tracking-tight">Records</h2>
                  <p className="text-xs text-muted">Files your modules keep · {records.length} {records.length === 1 ? "item" : "items"}</p>
                </div>
              </div>
            </section>
            {/* One grouped list, a row per module */}
            <div className="overflow-hidden rounded-card bg-surface shadow-card">
              {RECORDS.map((r) => {
                const count = records.filter((f) => f.folder === r.folder).length;
                return (
                  <Link key={r.folder} href={recordsHref(r.folder)} className="mi-host flex min-h-16 items-center gap-3 border-line px-4 py-2.5 hover:bg-surface-muted [&:not(:first-child)]:border-t">
                    <ModuleIcon name={r.icon} size={38} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{r.label}</p>
                      <p className="truncate text-xs text-muted">{r.description}</p>
                    </div>
                    <span className="text-lg font-bold tabular-nums text-fg">{count}</span>
                    <AppIcon name="arrow-right" size={18} className="text-muted" />
                  </Link>
                );
              })}
            </div>
            </div>
          </>
        )}
      </div>

      <UploadProgress job={job} onClose={closeJob} />

      {/* Short messages for delete / duplicate / hide */}
      <AnimatePresence>
        {toast && (
          <motion.div key="toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} role="status"
            className={`fixed bottom-6 left-1/2 z-50 w-[min(92vw,34rem)] -translate-x-1/2 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg ${toast.ok ? "bg-accent text-on-accent" : "bg-danger text-white"}`}>
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
