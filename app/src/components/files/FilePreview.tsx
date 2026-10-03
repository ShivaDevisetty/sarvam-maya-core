"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { HEIC_EXT, NO_BROWSER_VIEW, TEXT_EXT, extensionOf } from "@/lib/fileKinds";
import { CopyButton, DeleteButton, DuplicateButton, HideButton, SaveButton } from "./FxButtons";

export type StoredFile = { id: string; fileName: string; category: "PHOTO" | "VIDEO" | "DOCUMENT" | "ZIP"; sizeBytes: number; mimeType: string; createdAt: string; hidden: boolean; folder?: string | null; providerPath?: string };
// Shown as a picture: anything on the Photos shelf, and images that modules keep on the Documents shelf (an ID photo).
export const isImage = (file: Pick<StoredFile, "category" | "mimeType">) => file.category === "PHOTO" || file.mimeType.startsWith("image/");

// Files > Documents > Vault holds locked shortcuts to Password Vault attachments ("vault:<itemId>/<attachmentId>").
export const vaultLink = (file: StoredFile) => { const m = /^vault:([^/]+)\/(.+)$/.exec(file.providerPath ?? ""); return m ? `/vault?item=${encodeURIComponent(m[1])}&file=${encodeURIComponent(m[2])}` : null; };

export const fileUrl = (file: StoredFile, inline = false) => `/api/files/${file.id}${inline ? "?inline=1" : ""}`;
export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${(bytes / 1073741824).toFixed(2)} GB`;
}
export const formatDate = (iso: string) => new Date(iso).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// iPhone HEIC/HEIF photos: Safari shows them as they are; elsewhere the <img> fails, so the photo is converted to JPEG
// in the page with heic-to (loaded only then, about 3 MB) and cached for the session. Nothing is converted on the Pi.
const heicCache = new Map<string, Promise<string>>();
function heicAsJpeg(file: StoredFile) {
  let job = heicCache.get(file.id);
  if (!job) {
    job = (async () => {
      const blob = await (await fetch(fileUrl(file, true))).blob();
      const { heicTo } = await import("heic-to/next");
      return URL.createObjectURL(await heicTo({ blob, type: "image/jpeg", quality: 0.85 }));
    })();
    job.catch(() => heicCache.delete(file.id));
    heicCache.set(file.id, job);
  }
  return job;
}

// A photo that also works for HEIC in any browser; renders `fallback` if the format can't be shown at all.
// `thumb`: start from the small cached thumbnail (Photos grid); if there is none, load the photo itself.
export function SmartImage({ file, className, alt = "", style, lazy = false, thumb = false, fallback }: { file: StoredFile; className?: string; alt?: string; style?: React.CSSProperties; lazy?: boolean; thumb?: boolean; fallback: React.ReactNode }) {
  const first = thumb ? `/api/files/${file.id}?thumb=1` : fileUrl(file, true);
  const [src, setSrc] = useState(first);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setSrc(first); setFailed(false); }, [file, first]);
  if (failed) return <>{fallback}</>;
  return (
    <img src={src} alt={alt} loading={lazy ? "lazy" : undefined} className={className} style={style}
      onError={() => { if (src.includes("thumb=1")) setSrc(fileUrl(file, true)); else if (HEIC_EXT.test(file.fileName) && !src.startsWith("blob:")) heicAsJpeg(file).then(setSrc).catch(() => setFailed(true)); else setFailed(true); }} />
  );
}

function NoPreview({ file, note }: { file: StoredFile; note?: string }) {
  return (
    <div className="py-10 text-center">
      <p className="text-sm font-medium">No preview for .{extensionOf(file.fileName) || "this"} files{note ? ` ${note}` : ""}</p>
      <p className="mt-1 text-xs text-gray-500">Save it to open it with an app on this device.</p>
    </div>
  );
}

type ZipEntry = { name: string; size: number; compressed: number; folder: boolean };

// What a file looks like opened: used by the full-screen viewer and the Preview pane.
export function FilePreview({ file, compact = false }: { file: StoredFile; compact?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const [zip, setZip] = useState<{ entries: ZipEntry[] | null; reason?: string } | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  useEffect(() => setVideoFailed(false), [file]);
  const isText = TEXT_EXT.test(file.fileName);
  const isPdf = file.mimeType === "application/pdf" || extensionOf(file.fileName) === "pdf";
  const isAudio = file.mimeType.startsWith("audio/");
  const vault = vaultLink(file);

  useEffect(() => {
    setText(null); setZip(null);
    const controller = new AbortController();
    // First 200 KB of a text file is plenty to read on screen.
    if (vault) return;
    if (isText) fetch(fileUrl(file, true), { headers: { Range: "bytes=0-204799" }, signal: controller.signal }).then((r) => r.text()).then(setText).catch(() => undefined);
    if (file.category === "ZIP") fetch(`/api/files/${file.id}?list=1`, { signal: controller.signal }).then((r) => r.json()).then(setZip).catch(() => undefined);
    return () => controller.abort();
  }, [file, isText, vault]);

  const box = compact ? "max-h-72" : "max-h-[70vh]";
  if (vault) return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <p className="text-sm font-semibold">Locked in the Password Vault</p>
      <p className="max-w-sm text-xs text-gray-500">This file is a Vaultwarden attachment. Opening it asks for a reason and your view password, and it is never saved to this device.</p>
      <a href={vault} className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent">Open in Password Vault</a>
    </div>
  );
  if (NO_BROWSER_VIEW.test(file.fileName)) return <NoPreview file={file} note="in a browser" />;
  if (isImage(file)) return <SmartImage file={file} alt={file.fileName} className={`mx-auto ${box} max-w-full rounded-xl object-contain`} fallback={<NoPreview file={file} note="in this browser" />} />;
  if (file.category === "VIDEO") {
    if (videoFailed) return <NoPreview file={file} note="in this browser (its video format isn't supported here)" />;
    return <video src={fileUrl(file, true)} controls preload="metadata" playsInline onError={() => setVideoFailed(true)} className={`mx-auto ${box} max-w-full rounded-xl bg-black`} />;
  }
  if (isAudio) return <audio src={fileUrl(file, true)} controls className="mx-auto w-full max-w-md" />;
  if (isPdf) return <iframe src={fileUrl(file, true)} title={file.fileName} className={`w-full rounded-xl bg-white ${compact ? "h-72" : "h-[70vh]"}`} />;
  if (isText) return <pre className={`${box} overflow-auto whitespace-pre-wrap rounded-xl bg-surface-muted p-4 text-left font-mono text-xs leading-relaxed shadow-inner`}>{text ?? "Loading…"}</pre>;
  if (file.category === "ZIP") {
    if (!zip) return <p className="py-8 text-center text-sm text-gray-500">Reading archive…</p>;
    if (!zip.entries) return <p className="py-8 text-center text-sm text-gray-500">{zip.reason}</p>;
    return (
      <div className={`${box} overflow-auto rounded-xl bg-surface-muted p-2 shadow-inner`}>
        <p className="px-2 py-1 text-xs text-gray-500">{zip.entries.length} {zip.entries.length === 1 ? "item" : "items"} inside (nothing is extracted)</p>
        <ul className="text-left text-xs">
          {zip.entries.map((entry) => (
            <li key={entry.name} className="flex justify-between gap-3 border-t border-line px-2 py-1.5 first:border-t-0">
              <span className="min-w-0 truncate font-mono">{entry.folder ? "📁 " : ""}{entry.name}</span>
              {!entry.folder && <span className="shrink-0 text-gray-500">{formatBytes(entry.size)}</span>}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return <NoPreview file={file} />;
}

// Full-screen viewer (liquid glass, since it floats over the page). Arrow keys move through `files`.
export function FileViewer({ files, index, onIndex, onClose, onDelete, onDuplicate, onToggleHidden }: { files: StoredFile[]; index: number | null; onIndex: (i: number) => void; onClose: () => void; onDelete: (file: StoredFile) => void; onDuplicate: (file: StoredFile) => void; onToggleHidden: (file: StoredFile) => void }) {
  const file = index === null ? null : files[index];
  useEffect(() => {
    if (!file) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight" && index! < files.length - 1) onIndex(index! + 1);
      if (event.key === "ArrowLeft" && index! > 0) onIndex(index! - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [file, index, files.length, onClose, onIndex]);

  return (
    <AnimatePresence>
      {file && (
        <motion.div key="viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-6" onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label={file.fileName} initial={{ scale: 0.97, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.97 }}
            onClick={(event) => event.stopPropagation()} className="liquid-glass relative flex max-h-full w-full max-w-5xl flex-col gap-3 rounded-3xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{file.fileName}</p>
                <p className="text-xs text-gray-500">{formatBytes(file.sizeBytes)} · {formatDate(file.createdAt)}{files.length > 1 ? ` · ${index! + 1} of ${files.length}` : ""}</p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface shadow-sm"><X size={17} /></button>
            </div>
            <div className="relative min-h-0 flex-1 overflow-auto">
              {isImage(file) ? <motion.div key={file.id} layoutId={`photo-${file.id}`} transition={{ type: "spring", damping: 30, stiffness: 300 }}><FilePreview file={file} /></motion.div> : <FilePreview key={file.id} file={file} />}
              {index! > 0 && <button type="button" onClick={() => onIndex(index! - 1)} aria-label="Previous" className="absolute left-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-surface shadow-md"><ChevronLeft size={20} /></button>}
              {index! < files.length - 1 && <button type="button" onClick={() => onIndex(index! + 1)} aria-label="Next" className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-surface shadow-md"><ChevronRight size={20} /></button>}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <CopyButton text={typeof window === "undefined" ? "" : new URL(fileUrl(file), window.location.origin).href} />
              <DuplicateButton onClick={() => onDuplicate(file)} />
              <HideButton hidden={file.hidden} onClick={() => onToggleHidden(file)} />
              <SaveButton href={fileUrl(file)} fileName={file.fileName} />
              <DeleteButton fileName={file.fileName} onConfirm={() => onDelete(file)} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
