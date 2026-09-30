"use client";

import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowDownToLine, Check, FolderOpen, Plus, Search, Trash2, Upload } from "lucide-react";
import { FolderIcon } from "@/components/files/FolderIcon";
import { PhotoIcon } from "@/components/files/PhotoIcon";
import { VideoIcon } from "@/components/files/VideoIcon";
import { ZipIcon } from "@/components/files/ZipIcon";

type Shelf = "ALL" | "PHOTO" | "VIDEO" | "DOCUMENT" | "ZIP";
type StoredFile = { id: string; fileName: string; category: Shelf; sizeBytes: number; mimeType: string; createdAt: string };

const SHELVES: { key: Shelf; label: string; description: string; color: string }[] = [
  { key: "PHOTO", label: "Photos", description: "Images and memories", color: "from-rose-500 to-orange-400" },
  { key: "VIDEO", label: "Videos", description: "Clips and recordings", color: "from-rose-500 to-pink-600" },
  { key: "DOCUMENT", label: "Documents", description: "Every document type", color: "from-blue-500 to-sky-600" },
  { key: "ZIP", label: "ZIP", description: "Compressed archives", color: "from-emerald-400 to-teal-500" },
];

export default function FilesPage() {
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [shelf, setShelf] = useState<Shelf>("ALL");
  const [query, setQuery] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function loadFiles() {
    const response = await fetch("/api/files");
    if (response.ok) setFiles(await response.json());
  }

  useEffect(() => {
    loadFiles();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const shelfParam = params.get("shelf");
      if (shelfParam && ["PHOTO", "VIDEO", "DOCUMENT", "ZIP", "ALL"].includes(shelfParam)) {
        setShelf(shelfParam as Shelf);
      } else if (window.location.hash.toLowerCase().includes("doc")) {
        setShelf("DOCUMENT");
      } else if (window.location.hash.toLowerCase().includes("photo")) {
        setShelf("PHOTO");
      } else if (window.location.hash.toLowerCase().includes("video")) {
        setShelf("VIDEO");
      } else if (window.location.hash.toLowerCase().includes("zip")) {
        setShelf("ZIP");
      }
    }
  }, []);

  async function uploadFiles(incoming: FileList | File[]) {
    if (!incoming.length) return;
    setUploading(true);
    setMessage("");
    const body = new FormData();
    Array.from(incoming).forEach((file) => body.append("files", file));
    const response = await fetch("/api/files", { method: "POST", body });
    const result = await response.json();
    setUploading(false);
    if (!response.ok) { setMessage(result.error || "Upload failed"); return; }
    setMessage(`${result.length} ${result.length === 1 ? "file" : "files"} placed in your vault`);
    loadFiles();
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    uploadFiles(event.dataTransfer.files);
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) uploadFiles(event.target.files);
    event.target.value = "";
  }

  async function deleteFile(id: string) {
    const response = await fetch(`/api/files/${id}`, { method: "DELETE" });
    if (response.ok) setFiles((current) => current.filter((file) => file.id !== id));
  }

  const visibleFiles = useMemo(() => files.filter((file) => (shelf === "ALL" || file.category === shelf) && file.fileName.toLowerCase().includes(query.toLowerCase())), [files, query, shelf]);
  const counts = Object.fromEntries(SHELVES.map((item) => [item.key, files.filter((file) => file.category === item.key).length]));

  const storageStats = useMemo(() => {
    const stats: Record<Shelf, { count: number; bytes: number }> = {
      ALL: { count: files.length, bytes: 0 },
      DOCUMENT: { count: 0, bytes: 0 },
      PHOTO: { count: 0, bytes: 0 },
      VIDEO: { count: 0, bytes: 0 },
      ZIP: { count: 0, bytes: 0 },
    };
    files.forEach((f) => {
      stats.ALL.bytes += f.sizeBytes;
      if (stats[f.category]) {
        stats[f.category].count += 1;
        stats[f.category].bytes += f.sizeBytes;
      }
    });
    return stats;
  }, [files]);

  function formatBytes(bytes: number) {
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  }

  return (
    <div className="min-h-screen p-5 sm:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Breadcrumb Navigation: Home > Files > Categories */}
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-gray-500">
          <Link href="/" className="transition hover:text-accent">Home</Link>
          <span className="text-gray-400">/</span>
          <button
            type="button"
            onClick={() => setShelf("ALL")}
            className={`transition hover:text-accent ${shelf === "ALL" ? "font-semibold text-accent" : ""}`}
          >
            Files
          </button>
          <span className="text-gray-400">/</span>
          <button
            type="button"
            onClick={() => setShelf("DOCUMENT")}
            className={`transition hover:text-accent ${shelf === "DOCUMENT" ? "font-semibold text-accent" : ""}`}
          >
            Documents
          </button>
          <span className="text-gray-400">/</span>
          <button
            type="button"
            onClick={() => setShelf("PHOTO")}
            className={`transition hover:text-accent ${shelf === "PHOTO" ? "font-semibold text-accent" : ""}`}
          >
            Photos
          </button>
          <span className="text-gray-400">/</span>
          <button
            type="button"
            onClick={() => setShelf("VIDEO")}
            className={`transition hover:text-accent ${shelf === "VIDEO" ? "font-semibold text-accent" : ""}`}
          >
            Videos
          </button>
          <span className="text-gray-400">/</span>
          <button
            type="button"
            onClick={() => setShelf("ZIP")}
            className={`transition hover:text-accent ${shelf === "ZIP" ? "font-semibold text-accent" : ""}`}
          >
            ZIP
          </button>
        </nav>

        <header className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-accent">The Cabinet</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Files</h1>
            <p className="mt-2 max-w-xl text-sm text-gray-500">A private four-shelf cabinet for everything you want to keep close.</p>
          </div>
          <button
            onClick={() => inputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-card bg-accent px-4 py-2.5 text-sm font-medium text-on-accent shadow-lg shadow-accent/20 hover:-translate-y-0.5"
          >
            <Plus size={17} /> Add files
          </button>
        </header>

        {/* macOS Finder Storage Breakdown Bar */}
        <div className="mb-6 rounded-2xl border border-surface-muted bg-surface p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">Storage Usage</span>
              <span className="rounded-full bg-blue-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400">
                macOS Finder
              </span>
            </div>
            <p className="font-mono text-xs text-gray-500">
              <strong className="text-gray-900 dark:text-white font-semibold">{formatBytes(storageStats.ALL.bytes)}</strong> used across {files.length} items
            </p>
          </div>

          {/* Segmented Bar */}
          <div className="h-3 w-full overflow-hidden rounded-full bg-surface-muted flex">
            {storageStats.ALL.bytes > 0 ? (
              <>
                {storageStats.DOCUMENT.bytes > 0 && (
                  <div
                    style={{ width: `${(storageStats.DOCUMENT.bytes / storageStats.ALL.bytes) * 100}%` }}
                    className="bg-[#007aff] transition-all"
                    title={`Documents: ${formatBytes(storageStats.DOCUMENT.bytes)}`}
                  />
                )}
                {storageStats.PHOTO.bytes > 0 && (
                  <div
                    style={{ width: `${(storageStats.PHOTO.bytes / storageStats.ALL.bytes) * 100}%` }}
                    className="bg-[#ff2d55] transition-all"
                    title={`Photos: ${formatBytes(storageStats.PHOTO.bytes)}`}
                  />
                )}
                {storageStats.VIDEO.bytes > 0 && (
                  <div
                    style={{ width: `${(storageStats.VIDEO.bytes / storageStats.ALL.bytes) * 100}%` }}
                    className="bg-rose-500 transition-all"
                    title={`Videos: ${formatBytes(storageStats.VIDEO.bytes)}`}
                  />
                )}
                {storageStats.ZIP.bytes > 0 && (
                  <div
                    style={{ width: `${(storageStats.ZIP.bytes / storageStats.ALL.bytes) * 100}%` }}
                    className="bg-[#30b0c7] transition-all"
                    title={`ZIP Archives: ${formatBytes(storageStats.ZIP.bytes)}`}
                  />
                )}
              </>
            ) : (
              <div className="w-full bg-gray-200 dark:bg-surface-muted" />
            )}
          </div>

          {/* Legend */}
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-gray-600">
              <span className="h-2 w-2 rounded-full bg-[#007aff]" />
              Documents ({formatBytes(storageStats.DOCUMENT.bytes)})
            </span>
            <span className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-gray-600">
              <span className="h-2 w-2 rounded-full bg-[#ff2d55]" />
              Photos ({formatBytes(storageStats.PHOTO.bytes)})
            </span>
            <span className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-gray-600">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Videos ({formatBytes(storageStats.VIDEO.bytes)})
            </span>
            <span className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-gray-600">
              <span className="h-2 w-2 rounded-full bg-[#30b0c7]" />
              ZIP Archives ({formatBytes(storageStats.ZIP.bytes)})
            </span>
          </div>
        </div>

        {/* Four Shelf Selector Cards with Custom Animated 3D Physical Badges */}
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {SHELVES.map((item) => {
            const isDoc = item.key === "DOCUMENT";
            const isPhoto = item.key === "PHOTO";
            const isVideo = item.key === "VIDEO";
            const isZip = item.key === "ZIP";
            const isSelected = shelf === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setShelf(item.key)}
                className={`group relative rounded-[24px] border p-5 text-left transition ${
                  isSelected
                    ? "border-accent bg-glass/80 shadow-lg dark:bg-white/10"
                    : "border-glass/70 bg-glass/45 hover:bg-glass/70 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
                }`}
              >
                <div className={`absolute -right-7 -top-8 h-24 w-24 rounded-full bg-gradient-to-br ${item.color} opacity-20 blur-xl transition group-hover:scale-125`} />
                <div className="relative flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center">
                    {isDoc && <FolderIcon iconOnly size="xs" checked={isSelected} />}
                    {isPhoto && <PhotoIcon iconOnly size="xs" checked={isSelected} />}
                    {isVideo && <VideoIcon iconOnly size="xs" checked={isSelected} />}
                    {isZip && <ZipIcon iconOnly size="xs" checked={isSelected} />}
                  </div>
                  <span className="text-2xl font-bold text-gray-800 dark:text-fg">{counts[item.key] || 0}</span>
                </div>
                <p className="relative mt-5 font-semibold">{item.label}</p>
                <p className="relative mt-1 text-xs text-gray-500">{item.description}</p>
              </button>
            );
          })}
        </div>

        {/* Featured Interactive 3D Folder Showcase when Documents shelf is active */}
        {shelf === "DOCUMENT" && (
          <div className="mb-6 flex flex-col items-center justify-center rounded-[26px] border border-glass/70 bg-glass/40 p-8 text-center backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
            <FolderIcon
              title="Documents"
              count={`${counts["DOCUMENT"] || 0} ${counts["DOCUMENT"] === 1 ? "item" : "items"}`}
              size="lg"
            />
            <p className="mt-4 text-xs text-gray-400">
              Interactive 3D folder: hover or click to expand papers
            </p>
          </div>
        )}

        {/* Featured Interactive Sunset Mountains Showcase when Photos shelf is active */}
        {shelf === "PHOTO" && (
          <div className="mb-6 flex flex-col items-center justify-center rounded-[26px] border border-glass/70 bg-glass/40 p-8 text-center backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
            <PhotoIcon
              title="Photos"
              count={`${counts["PHOTO"] || 0} ${counts["PHOTO"] === 1 ? "item" : "items"}`}
              size="lg"
            />
            <p className="mt-4 text-xs text-gray-400">
              Interactive sunset landscape: hover to see parallax mountains & glowing sun rings
            </p>
          </div>
        )}

        {/* Featured Interactive Cinema Clapperboard Showcase when Videos shelf is active */}
        {shelf === "VIDEO" && (
          <div className="mb-6 flex flex-col items-center justify-center rounded-[26px] border border-glass/70 bg-glass/40 p-8 text-center backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
            <VideoIcon
              title="Videos"
              count={`${counts["VIDEO"] || 0} ${counts["VIDEO"] === 1 ? "item" : "items"}`}
              size="lg"
            />
            <p className="mt-4 text-xs text-gray-400">
              Interactive clapperboard: hover to open clapper stick & illuminate play lens
            </p>
          </div>
        )}

        {/* Featured Interactive Zipper Archive Box Showcase when ZIP shelf is active */}
        {shelf === "ZIP" && (
          <div className="mb-6 flex flex-col items-center justify-center rounded-[26px] border border-glass/70 bg-glass/40 p-8 text-center backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
            <ZipIcon
              title="Compressed Archives"
              count={`${counts["ZIP"] || 0} ${counts["ZIP"] === 1 ? "archive" : "archives"}`}
              size="lg"
            />
            <p className="mt-4 text-xs text-gray-400">
              Interactive zipper archive: hover to slide zipper down & reveal compressed files
            </p>
          </div>
        )}

        {/* Drag and Drop Zone */}
        <div
          onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`mb-6 cursor-pointer rounded-[26px] border border-dashed p-7 text-center transition ${
            dragging ? "border-accent bg-accent/10" : "border-accent/35 bg-glass/35 hover:bg-glass/55 dark:bg-white/5 dark:hover:bg-white/10"
          }`}
        >
          <input ref={inputRef} type="file" multiple className="hidden" onChange={handleInput} />
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent">
            <Upload size={21} />
          </div>
          <p className="mt-3 text-sm font-semibold">{uploading ? "Placing files in your cabinet..." : "Drop files here, or click to browse"}</p>
          <p className="mt-1 text-xs text-gray-500">Photos, videos, documents, and ZIP archives up to 100 MB each</p>
        </div>

        {message && <p className="mb-4 flex items-center gap-2 text-sm text-accent"><Check size={16} />{message}</p>}

        {/* File List Section */}
        <section className="overflow-hidden rounded-[26px] border border-glass/75 bg-glass/50 shadow-[0_18px_50px_color-mix(in_oklab,var(--text)_8%,transparent)] backdrop-blur-xl dark:border-white/10 dark:bg-white/5">
          <div className="flex flex-col justify-between gap-3 border-b border-glass/70 p-4 sm:flex-row sm:items-center dark:border-white/10">
            <div className="flex items-center gap-3">
              {shelf === "DOCUMENT" && (
                <div className="flex h-9 w-9 items-center justify-center">
                  <FolderIcon iconOnly size="xs" checked />
                </div>
              )}
              {shelf === "PHOTO" && (
                <div className="flex h-9 w-9 items-center justify-center">
                  <PhotoIcon iconOnly size="xs" checked />
                </div>
              )}
              {shelf === "VIDEO" && (
                <div className="flex h-9 w-9 items-center justify-center">
                  <VideoIcon iconOnly size="xs" checked />
                </div>
              )}
              {shelf === "ZIP" && (
                <div className="flex h-9 w-9 items-center justify-center">
                  <ZipIcon iconOnly size="xs" checked />
                </div>
              )}
              <div>
                <h2 className="font-semibold">{shelf === "ALL" ? "Everything" : SHELVES.find((item) => item.key === shelf)?.label}</h2>
                <p className="mt-1 text-xs text-gray-500">{visibleFiles.length} {visibleFiles.length === 1 ? "item" : "items"}</p>
              </div>
            </div>
            <label className="flex items-center gap-2 rounded-xl bg-glass/65 px-3 py-2 text-sm dark:bg-white/10">
              <Search size={16} className="text-gray-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search files" className="w-full bg-transparent outline-none sm:w-48" />
            </label>
          </div>

          <div className="divide-y divide-white/70 dark:divide-white/10">
            {visibleFiles.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center">
                {shelf === "DOCUMENT" ? (
                  <div className="py-2 flex flex-col items-center">
                    <FolderIcon title="Documents" count={0} size="md" />
                    <p className="mt-4 text-xs text-gray-500">Add a document above to place it on this shelf.</p>
                  </div>
                ) : shelf === "PHOTO" ? (
                  <div className="py-2 flex flex-col items-center">
                    <PhotoIcon title="Photos" count={0} size="md" />
                    <p className="mt-4 text-xs text-gray-500">Drop pictures above to build your private photo album.</p>
                  </div>
                ) : shelf === "VIDEO" ? (
                  <div className="py-2 flex flex-col items-center">
                    <VideoIcon title="Videos" count={0} size="md" />
                    <p className="mt-4 text-xs text-gray-500">Upload video recordings to keep your memories moving.</p>
                  </div>
                ) : shelf === "ZIP" ? (
                  <div className="py-2 flex flex-col items-center">
                    <ZipIcon title="ZIP Archives" count={0} size="md" />
                    <p className="mt-4 text-xs text-gray-500">Drop ZIP or tarball archives to store them compressed.</p>
                  </div>
                ) : (
                  <>
                    <FolderOpen className="mx-auto mb-3 text-accent" size={30} />
                    <p className="text-sm font-medium">This shelf is empty</p>
                    <p className="mt-1 text-xs text-gray-500">Add a file and it will land here automatically.</p>
                  </>
                )}
              </div>
            ) : (
              visibleFiles.map((file) => <FileRow key={file.id} file={file} onDelete={deleteFile} />)
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function FileRow({ file, onDelete }: { file: StoredFile; onDelete: (id: string) => void }) {
  const isImage = file.category === "PHOTO";
  const isDoc = file.category === "DOCUMENT";
  const isVideo = file.category === "VIDEO";
  const isZip = file.category === "ZIP";

  return (
    <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="group flex items-center gap-3 p-4 hover:bg-glass/45 sm:gap-4 dark:hover:bg-white/5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-accent">
        {isImage && <PhotoIcon iconOnly size="xs" />}
        {isDoc && <FolderIcon iconOnly size="xs" />}
        {isVideo && <VideoIcon iconOnly size="xs" />}
        {isZip && <ZipIcon iconOnly size="xs" />}
        {!isImage && !isDoc && !isVideo && !isZip && <FolderOpen size={18} />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{file.fileName}</p>
        <p className="mt-1 text-xs text-gray-500">{formatBytes(file.sizeBytes)} · {new Date(file.createdAt).toLocaleDateString()}</p>
      </div>
      <a href={`/api/files/${file.id}`} download aria-label={`Download ${file.fileName}`} className="rounded-xl p-2 text-gray-400 hover:bg-surface-muted hover:text-accent">
        <ArrowDownToLine size={17} />
      </a>
      <button aria-label={`Delete ${file.fileName}`} onClick={() => onDelete(file.id)} className="rounded-xl p-2 text-gray-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40">
        <Trash2 size={17} />
      </button>
    </motion.div>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}
