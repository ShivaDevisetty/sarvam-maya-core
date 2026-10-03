"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowDownUp, ArrowLeft, Check, ChevronDown, ChevronRight, LayoutGrid, MoreHorizontal, Search } from "lucide-react";
import { KIND_ACCEPT, KIND_LABEL, NO_BROWSER_VIEW, extensionOf, type FileKind } from "@/lib/fileKinds";
import { ModuleIcon } from "@/components/icons/ModuleIcon";
import type { RECORDS } from "@/lib/moduleFolders";
import { FolderIcon } from "./FolderIcon";
import { PhotoIcon } from "./PhotoIcon";
import { VideoIcon } from "./VideoIcon";
import { ZipIcon } from "./ZipIcon";
import { AddFilesButton, CopyButton, DeleteButton, DropZone, DuplicateButton, HideButton, SaveButton } from "./FxButtons";
import { FilePreview, FileViewer, SmartImage, fileUrl, formatBytes, formatDate, isImage, type StoredFile } from "./FilePreview";

// ---- Sort & View choices, like Windows File Explorer, remembered per category in this browser ----
type SortKey = "name" | "date" | "type" | "size";
type GroupKey = "none" | "type" | "date" | "size";
type ViewKey = "xl" | "lg" | "md" | "sm" | "list" | "details" | "tiles" | "content";
type Prefs = { sort: SortKey; dir: "asc" | "desc"; group: GroupKey; view: ViewKey; pane: "none" | "details" | "preview"; showExt: boolean; checkboxes: boolean; showHidden: boolean };
const DEFAULTS = (kind: FileKind): Prefs => ({ sort: "date", dir: "desc", group: "none", view: kind === "PHOTO" || kind === "VIDEO" ? "lg" : "details", pane: "none", showExt: true, checkboxes: false, showHidden: false });
const VIEWS: [ViewKey, string][] = [["xl", "Extra large icons"], ["lg", "Large icons"], ["md", "Medium icons"], ["sm", "Small icons"], ["list", "List"], ["details", "Details"], ["tiles", "Tiles"], ["content", "Content"]];

function usePrefs(kind: FileKind): [Prefs, (patch: Partial<Prefs>) => void] {
  const key = `files.view.${kind}`;
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS(kind));
  useEffect(() => { try { const saved = localStorage.getItem(key); setPrefs(saved ? { ...DEFAULTS(kind), ...JSON.parse(saved) } : DEFAULTS(kind)); } catch { setPrefs(DEFAULTS(kind)); } }, [key, kind]);
  const update = (patch: Partial<Prefs>) => setPrefs((current) => { const next = { ...current, ...patch }; try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode */ } return next; });
  return [prefs, update];
}

const typeName = (file: StoredFile) => { const ext = extensionOf(file.fileName); return ext ? `${ext.toUpperCase()} file` : "File"; };
const displayName = (file: StoredFile, showExt: boolean) => (showExt ? file.fileName : file.fileName.replace(/\.[^.]+$/, ""));

function groupOf(file: StoredFile, group: GroupKey) {
  if (group === "type") return typeName(file);
  if (group === "size") { const b = file.sizeBytes; return b === 0 ? "Empty" : b < 16384 ? "Tiny (0 - 16 KB)" : b < 1048576 ? "Small (16 KB - 1 MB)" : b < 134217728 ? "Medium (1 - 128 MB)" : "Large (128 MB - 1 GB)"; }
  const days = Math.floor((Date.now() - Date.parse(file.createdAt)) / 86400000);
  return days < 1 ? "Today" : days < 2 ? "Yesterday" : days < 7 ? "Earlier this week" : days < 31 ? "Earlier this month" : days < 365 ? "Earlier this year" : "A long time ago";
}

// ---- Small visuals ----
const GLYPH: Record<string, string> = { pdf: "#E5484D", doc: "#2B6CB0", docx: "#2B6CB0", xls: "#2F855A", xlsx: "#2F855A", csv: "#2F855A", ppt: "#DD6B20", pptx: "#DD6B20", txt: "#718096", md: "#718096" };
function FileGlyph({ file, size }: { file: StoredFile; size: number }) {
  if (file.category === "ZIP") return <span className="grid place-items-center" style={{ width: size, height: size }}><ZipIcon iconOnly size="xs" /></span>;
  const ext = extensionOf(file.fileName);
  return (
    <span className="relative grid place-items-center rounded-lg bg-surface shadow-sm" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none" stroke="currentColor" strokeWidth="1.6" className="text-gray-400" aria-hidden><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>
      {ext && size >= 32 && <span className="absolute bottom-[14%] rounded px-1 text-[9px] font-bold uppercase text-white" style={{ background: GLYPH[ext] ?? "var(--accent)" }}>{ext.slice(0, 4)}</span>}
    </span>
  );
}

// Thumbnail: real image for photos, a playable video where there's room (videos play in place), a glyph otherwise.
// HEIC photos are converted in the browser when needed; formats no browser can show get a glyph.
// `shared`: the main grid's photo carries a layoutId, so opening it zooms the photo into the viewer (framer-motion
// shared layout). Only one thumbnail per file may have it, so small list icons and the preview pane don't.
// A small folder glyph in the palette's accent colour.
function FolderOpenIcon() {
  return (
    <svg viewBox="0 0 40 32" width="40" height="32" aria-hidden="true">
      <path d="M3 6a3 3 0 0 1 3-3h9l4 4h15a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="var(--accent)" opacity=".85" />
      <path d="M3 12h34v15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="var(--accent)" />
      <path d="M3 12h34" stroke="white" strokeOpacity=".35" />
    </svg>
  );
}

function Thumb({ file, size, playable, shared = false }: { file: StoredFile; size: number; playable: boolean; shared?: boolean }) {
  if (NO_BROWSER_VIEW.test(file.fileName)) return <FileGlyph file={file} size={size} />;
  if (isImage(file) && shared) return <motion.div layoutId={`photo-${file.id}`} className="h-full w-full"><SmartImage file={file} lazy thumb={size <= 400} className="h-full w-full rounded-xl object-cover" style={{ maxHeight: size }} fallback={<FileGlyph file={file} size={size} />} /></motion.div>;
  if (isImage(file)) return <SmartImage file={file} lazy thumb={size <= 400} className="h-full w-full rounded-xl object-cover" style={{ maxHeight: size }} fallback={<FileGlyph file={file} size={size} />} />;
  if (file.category === "VIDEO" && playable) return <video src={fileUrl(file, true)} controls preload="metadata" className="h-full w-full rounded-xl bg-black object-contain" style={{ maxHeight: size }} onClick={(event) => event.stopPropagation()} />;
  if (file.category === "VIDEO") return <span className="grid place-items-center" style={{ width: size, height: size }}><VideoIcon iconOnly size="xs" /></span>;
  return <FileGlyph file={file} size={size} />;
}

// ---- Explorer-style dropdown menu ----
function Menu({ label, icon, children }: { label: string; icon: ReactNode; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", onDown); window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-xs font-semibold shadow-sm">
        {icon}{label}<ChevronDown size={14} className={`transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div role="menu" className="liquid-glass absolute right-0 z-40 mt-2 max-h-[70vh] w-64 overflow-auto rounded-2xl p-1.5 text-sm">{children(() => setOpen(false))}</div>}
    </div>
  );
}
function Item({ checked, onClick, children, role = "menuitemradio" }: { checked?: boolean; onClick: () => void; children: ReactNode; role?: "menuitemradio" | "menuitemcheckbox" | "menuitem" }) {
  return (
    <button type="button" role={role} aria-checked={role === "menuitem" ? undefined : Boolean(checked)} onClick={onClick} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left hover:bg-accent-soft">
      <span className="grid w-4 place-items-center">{checked && <Check size={14} className="text-accent" />}</span>{children}
    </button>
  );
}
function Sub({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left hover:bg-accent-soft">
        <span className="w-4" />{label}<ChevronRight size={14} className={`ml-auto transition ${open ? "rotate-90" : ""}`} />
      </button>
      {open && <div className="ml-4 border-l border-line pl-1">{children}</div>}
    </div>
  );
}
const Rule = () => <div className="my-1 h-px bg-line" />;

const EMPTY: Record<FileKind, string> = {
  PHOTO: "No photos yet. Drag and drop or browse to add some.",
  VIDEO: "No videos yet. Drag and drop or browse to add some.",
  DOCUMENT: "No documents yet. Drag and drop or browse to add some.",
  ZIP: "No archives yet. Drag and drop or browse to add some.",
};
const KindIcon = ({ kind, size = "xs" as const }: { kind: FileKind; size?: "xs" }) =>
  kind === "PHOTO" ? <PhotoIcon iconOnly size={size} /> : kind === "VIDEO" ? <VideoIcon iconOnly size={size} /> : kind === "ZIP" ? <ZipIcon iconOnly size={size} /> : <FolderIcon iconOnly size={size} />;

// "⋯" on each file: Duplicate, Hide/Unhide, Copy link.
function MoreMenu({ file, onDuplicate, onToggleHidden }: { file: StoredFile; onDuplicate: () => void; onToggleHidden: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);
  return (
    <span ref={ref} className="relative">
      <button type="button" aria-label={`More actions for ${file.fileName}`} aria-haspopup="menu" aria-expanded={open} onClick={(event) => { event.stopPropagation(); setOpen(!open); }} className="fx-btn fx-icon" style={{ height: 30 }}>
        <MoreHorizontal size={15} />
      </button>
      {open && (
        <span role="menu" className="liquid-glass absolute right-0 top-full z-30 mt-1.5 flex w-max flex-col gap-1.5 rounded-2xl p-2" onClick={(event) => event.stopPropagation()}>
          <DuplicateButton onClick={() => { setOpen(false); onDuplicate(); }} />
          <HideButton hidden={file.hidden} onClick={() => { setOpen(false); onToggleHidden(); }} />
          <CopyButton text={new URL(fileUrl(file), window.location.origin).href} />
        </span>
      )}
    </span>
  );
}

// `record` opens a Files › Records folder (a module's files): no upload here, because files added in the module stay
// linked to their entry there.
export function CategoryView({ kind, folder = null, folders = [], files, busy, onUpload, onDelete, onDuplicate, onHide, record }: { record?: (typeof RECORDS)[number]; kind: FileKind; folder?: string | null; folders?: { name: string; count: number }[]; files: StoredFile[]; busy: boolean; onUpload: (files: File[], kind: FileKind) => void; onDelete: (ids: string[]) => void; onDuplicate: (ids: string[]) => void; onHide: (ids: string[], hidden: boolean) => void }) {
  const [prefs, setPrefs] = usePrefs(kind);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [viewer, setViewer] = useState<number | null>(null);
  const [maxMb, setMaxMb] = useState<number | null>(null); // Settings > Data & Storage > Uploads
  useEffect(() => { fetch("/api/storage/settings").then((r) => (r.ok ? r.json() : null)).then((d) => d && setMaxMb(d.settings.maxUploadMb)).catch(() => undefined); }, []);
  const input = useRef<HTMLInputElement>(null);
  const label = KIND_LABEL[kind].many;

  const shown = useMemo(() => {
    const list = files.filter((file) => (prefs.showHidden || !file.hidden) && file.fileName.toLowerCase().includes(query.toLowerCase()));
    const value = (file: StoredFile) => prefs.sort === "name" ? file.fileName.toLowerCase() : prefs.sort === "type" ? `${extensionOf(file.fileName)} ${file.fileName.toLowerCase()}` : prefs.sort === "size" ? file.sizeBytes : Date.parse(file.createdAt);
    return list.sort((a, b) => { const x = value(a), y = value(b); const r = x < y ? -1 : x > y ? 1 : 0; return prefs.dir === "asc" ? r : -r; });
  }, [files, query, prefs.sort, prefs.dir, prefs.showHidden]);
  const hiddenCount = files.filter((file) => file.hidden).length;
  const groups = useMemo(() => {
    if (prefs.group === "none") return [{ name: "", items: shown }];
    const map = new Map<string, StoredFile[]>();
    for (const file of shown) { const g = groupOf(file, prefs.group); map.set(g, [...(map.get(g) ?? []), file]); }
    return [...map.entries()].map(([name, items]) => ({ name, items }));
  }, [shown, prefs.group]);

  const current = shown.find((file) => file.id === selected) ?? null;
  const checkedFiles = shown.filter((file) => checked.has(file.id));
  const open = (file: StoredFile) => setViewer(shown.findIndex((f) => f.id === file.id));
  // With a pane on, a click selects (shown in the pane) and a double-click opens; otherwise a click opens.
  const activate = (file: StoredFile) => { setSelected(file.id); if (prefs.pane === "none") open(file); };
  const toggle = (id: string) => setChecked((set) => { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const remove = (ids: string[]) => { onDelete(ids); setChecked((set) => { const next = new Set(set); ids.forEach((id) => next.delete(id)); return next; }); if (selected && ids.includes(selected)) setSelected(null); };
  function saveAll() { for (const file of checkedFiles) { const a = document.createElement("a"); a.href = fileUrl(file); a.download = file.fileName; a.click(); } }

  const actions = (file: StoredFile, labelled = false) => (
    <span className="file-actions flex shrink-0 gap-1.5" onClick={(event) => event.stopPropagation()}>
      <SaveButton href={fileUrl(file)} fileName={file.fileName} iconOnly={!labelled} />
      <DeleteButton fileName={file.fileName} onConfirm={() => remove([file.id])} iconOnly={!labelled} />
      <MoreMenu file={file} onDuplicate={() => onDuplicate([file.id])} onToggleHidden={() => onHide([file.id], !file.hidden)} />
    </span>
  );
  const box = (file: StoredFile) => prefs.checkboxes && (
    <input type="checkbox" checked={checked.has(file.id)} onChange={() => toggle(file.id)} onClick={(event) => event.stopPropagation()} aria-label={`Select ${file.fileName}`} className="h-4 w-4 shrink-0 accent-[var(--accent)]" />
  );
  const itemProps = (file: StoredFile) => ({
    "data-selected": selected === file.id, "data-hidden": file.hidden, tabIndex: 0,
    onClick: () => activate(file), onDoubleClick: () => open(file),
    onKeyDown: (event: React.KeyboardEvent) => { if (event.key === "Enter") open(file); if (event.key === "Delete" && window.confirm(`Move "${file.fileName}" to the Trash?`)) remove([file.id]); },
    className: `file-item group cursor-pointer outline-none transition ${selected === file.id ? "ring-2 ring-accent" : ""}`,
  });

  function renderGroup(items: StoredFile[]) {
    const v = prefs.view;
    if (v === "xl" || v === "lg" || v === "md") {
      const size = v === "xl" ? 240 : v === "lg" ? 170 : 116;
      return (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${size}px, 100%), 1fr))` }}>
          {items.map((file) => (
            <div key={file.id} {...itemProps(file)} className={`${itemProps(file).className} flex flex-col gap-2 rounded-2xl bg-surface p-2.5 shadow-sm`}>
              <div className="relative grid place-items-center overflow-hidden rounded-xl bg-surface-muted" style={{ height: size }}>
                <Thumb file={file} size={size} playable={v !== "md"} shared />
                {prefs.checkboxes && <span className="absolute left-2 top-2">{box(file)}</span>}
              </div>
              <div className="flex items-center gap-2 px-1">
                <span className="min-w-0 flex-1"><span className="line-clamp-2 break-all text-xs font-semibold" title={file.fileName}>{displayName(file, prefs.showExt)}</span>{v !== "md" && <span className="block text-[11px] text-gray-500">{formatBytes(file.sizeBytes)}</span>}</span>
                {actions(file)}
              </div>
            </div>
          ))}
        </div>
      );
    }
    if (v === "sm" || v === "list") {
      return (
        <div className={v === "list" ? "gap-x-6 [column-width:16rem]" : "grid gap-1.5 [grid-template-columns:repeat(auto-fill,minmax(min(15rem,100%),1fr))]"}>
          {items.map((file) => (
            <div key={file.id} {...itemProps(file)} className={`${itemProps(file).className} mb-1 flex break-inside-avoid items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-accent-soft`}>
              {box(file)}<span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded"><Thumb file={file} size={24} playable={false} /></span>
              <span className="min-w-0 flex-1 truncate text-sm">{displayName(file, prefs.showExt)}</span>{actions(file)}
            </div>
          ))}
        </div>
      );
    }
    if (v === "details") {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-gray-500"><tr>
              {prefs.checkboxes && <th className="w-8 p-2" />}<th className="p-2 font-medium">Name</th><th className="hidden p-2 font-medium sm:table-cell">Date modified</th><th className="hidden p-2 font-medium md:table-cell">Type</th><th className="p-2 text-right font-medium">Size</th><th className="w-24 p-2" />
            </tr></thead>
            <tbody>
              {items.map((file) => (
                <tr key={file.id} {...itemProps(file)} className={`${itemProps(file).className} border-t border-line hover:bg-accent-soft`}>
                  {prefs.checkboxes && <td className="p-2">{box(file)}</td>}
                  <td className="p-2"><span className="flex items-center gap-2"><span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded"><Thumb file={file} size={28} playable={false} /></span><span className="truncate">{displayName(file, prefs.showExt)}</span></span></td>
                  <td className="hidden whitespace-nowrap p-2 text-gray-500 sm:table-cell">{formatDate(file.createdAt)}</td>
                  <td className="hidden p-2 text-gray-500 md:table-cell">{typeName(file)}</td>
                  <td className="whitespace-nowrap p-2 text-right text-gray-500">{formatBytes(file.sizeBytes)}</td>
                  <td className="p-2">{actions(file)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (v === "tiles") {
      return (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(17rem,100%),1fr))]">
          {items.map((file) => (
            <div key={file.id} {...itemProps(file)} className={`${itemProps(file).className} flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-sm`}>
              {box(file)}<span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-muted"><Thumb file={file} size={56} playable={false} /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{displayName(file, prefs.showExt)}</span><span className="block text-xs text-gray-500">{typeName(file)}</span><span className="block text-xs text-gray-500">{formatBytes(file.sizeBytes)}</span></span>
              {actions(file)}
            </div>
          ))}
        </div>
      );
    }
    return ( // content
      <div className="flex flex-col divide-y divide-line">
        {items.map((file) => (
          <div key={file.id} {...itemProps(file)} className={`${itemProps(file).className} flex flex-col gap-3 py-3 sm:flex-row sm:items-center`}>
            <span className="flex min-w-0 flex-1 items-center gap-3">
              {box(file)}<span className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-muted"><Thumb file={file} size={64} playable={file.category === "VIDEO"} /></span>
              <span className="min-w-0"><span className="block truncate font-semibold">{displayName(file, prefs.showExt)}</span><span className="block text-xs text-gray-500">{typeName(file)}</span></span>
            </span>
            <span className="text-xs text-gray-500 sm:w-44">Date modified: {formatDate(file.createdAt)}<br />Size: {formatBytes(file.sizeBytes)}</span>
            {actions(file, true)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header: back link, category name, item count, tools */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          {folder && !record
            ? <Link href={`/files?cat=${kind}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"><ArrowLeft size={14} />Back to {label}</Link>
            : <Link href="/files" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"><ArrowLeft size={14} />Back to Files</Link>}
          <div className="mt-2 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center">{record ? <ModuleIcon name={record.icon} size={44} /> : <KindIcon kind={kind} />}</span>
            <div>{(folder || record) && <p className="text-xs font-semibold text-gray-500">Files › {record ? "Records" : label}</p>}<h1 className="text-3xl font-bold tracking-tight">{record?.folder ?? folder ?? label}</h1><p className="text-sm text-gray-500">{files.length} {files.length === 1 ? "item" : "items"}{hiddenCount ? ` · ${hiddenCount} hidden` : ""}</p></div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-9 items-center gap-2 rounded-full bg-surface px-3 text-sm shadow-inner">
            <Search size={15} className="text-gray-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${label.toLowerCase()}`} className="w-32 bg-transparent !shadow-none outline-none sm:w-40" />
          </label>
          <Menu label="Sort" icon={<ArrowDownUp size={14} />}>
            {(close) => (<>
              {([["name", "Name"], ["date", "Date modified"], ["type", "Type"]] as [SortKey, string][]).map(([k, t]) => <Item key={k} checked={prefs.sort === k} onClick={() => { setPrefs({ sort: k }); close(); }}>{t}</Item>)}
              <Sub label="More"><Item checked={prefs.sort === "size"} onClick={() => { setPrefs({ sort: "size" }); close(); }}>Size</Item></Sub>
              <Rule />
              <Item checked={prefs.dir === "asc"} onClick={() => { setPrefs({ dir: "asc" }); close(); }}>Ascending</Item>
              <Item checked={prefs.dir === "desc"} onClick={() => { setPrefs({ dir: "desc" }); close(); }}>Descending</Item>
              <Rule />
              <Sub label="Group by">
                {([["none", "(None)"], ["type", "Type"], ["date", "Date modified"], ["size", "Size"]] as [GroupKey, string][]).map(([k, t]) => <Item key={k} checked={prefs.group === k} onClick={() => { setPrefs({ group: k }); close(); }}>{t}</Item>)}
              </Sub>
            </>)}
          </Menu>
          <Menu label="View" icon={<LayoutGrid size={14} />}>
            {(close) => (<>
              {VIEWS.map(([k, t]) => <Item key={k} checked={prefs.view === k} onClick={() => { setPrefs({ view: k }); close(); }}>{t}</Item>)}
              <Rule />
              <Item role="menuitemcheckbox" checked={prefs.pane === "details"} onClick={() => setPrefs({ pane: prefs.pane === "details" ? "none" : "details" })}>Details pane</Item>
              <Item role="menuitemcheckbox" checked={prefs.pane === "preview"} onClick={() => setPrefs({ pane: prefs.pane === "preview" ? "none" : "preview" })}>Preview pane</Item>
              <Rule />
              <Sub label="Show">
                <Item role="menuitemcheckbox" checked={prefs.showExt} onClick={() => setPrefs({ showExt: !prefs.showExt })}>File name extensions</Item>
                <Item role="menuitemcheckbox" checked={prefs.checkboxes} onClick={() => setPrefs({ checkboxes: !prefs.checkboxes })}>Item check boxes</Item>
                <Item role="menuitemcheckbox" checked={prefs.showHidden} onClick={() => setPrefs({ showHidden: !prefs.showHidden })}>Hidden items</Item>
              </Sub>
            </>)}
          </Menu>
          {!record && <AddFilesButton onClick={() => input.current?.click()} />}
        </div>
      </div>

      {/* Upload: files dropped or browsed here are saved only in this category */}
      <input ref={input} type="file" multiple accept={KIND_ACCEPT[kind]} className="hidden" onChange={(event) => { if (event.target.files?.length) onUpload(Array.from(event.target.files), kind); event.target.value = ""; }} />
      {record ? (
        <p className="rounded-2xl border border-dashed border-surface-muted px-4 py-3 text-sm text-gray-500">
          {record.description}. These files come from <Link href={record.href} className="font-semibold text-accent hover:underline">{record.module}</Link>: add new ones there so they stay linked to their entry. Deleting one here moves it to the Trash.
        </p>
      ) : (
        <DropZone busy={busy} onBrowse={() => input.current?.click()} onFiles={(list) => onUpload(Array.from(list), kind)}
          title={folder ? `Upload ${label.toLowerCase()} to ${folder}: drag and drop, or browse` : `Upload ${label.toLowerCase()}: drag and drop, or browse`} hint={`${label} only · several at once ${maxMb ? ` · up to ${maxMb} MB each` : ""}`} />
      )}

      {/* Folders in this shelf (e.g. My IDs, filled from that module) */}
      {!folder && folders.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {folders.map((f) => (
            <Link key={f.name} href={`/files?cat=${kind}&folder=${encodeURIComponent(f.name)}`}
              className="flex items-center gap-3 rounded-2xl bg-surface py-2.5 pl-3 pr-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <FolderOpenIcon />
              <span><span className="block text-sm font-semibold">{f.name}</span><span className="text-xs text-gray-500">{f.count} {f.count === 1 ? "item" : "items"}</span></span>
            </Link>
          ))}
        </div>
      )}

      {/* Bulk actions when item check boxes are on */}
      {prefs.checkboxes && checkedFiles.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface p-2.5 pl-4 text-sm shadow-sm">
          <span className="font-semibold">{checkedFiles.length} selected</span>
          <button type="button" onClick={() => setChecked(new Set())} className="text-xs text-accent">Clear</button>
          <span className="flex-1" />
          <button type="button" onClick={saveAll} className="fx-btn fx-save"><span>Save all</span></button>
          <button type="button" onClick={() => onDuplicate(checkedFiles.map((f) => f.id))} className="fx-btn fx-dup"><span>Duplicate</span></button>
          <button type="button" onClick={() => onHide(checkedFiles.map((f) => f.id), !checkedFiles.every((f) => f.hidden))} className="fx-btn fx-hide"><span>{checkedFiles.every((f) => f.hidden) ? "Unhide" : "Hide"}</span></button>
          <button type="button" onClick={() => { if (window.confirm(`Move ${checkedFiles.length} files to the Trash? They can be restored from Settings > Data & Storage.`)) remove(checkedFiles.map((f) => f.id)); }} className="fx-btn fx-delete"><span>Delete all</span></button>
        </div>
      )}

      <div className={`grid items-start gap-5 ${prefs.pane !== "none" ? "lg:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
        <section className="min-w-0 rounded-[26px] bg-surface p-4 shadow-md sm:p-5">
          {files.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <KindIcon kind={kind} />
              <p className="text-sm font-medium">{folder ? `${folder} is empty.` : folders.length ? `No loose ${label.toLowerCase()} here. Open a folder above.` : EMPTY[kind]}</p>
            </div>
          ) : shown.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-500">{query ? <>Nothing matches &ldquo;{query}&rdquo;.</> : <>Everything here is hidden. Turn on View › Show › Hidden items to see it.</>}</p>
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((group) => (
                <div key={group.name || "all"}>
                  {group.name && <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-accent">{group.name} <span className="text-gray-400">({group.items.length})</span><span className="h-px flex-1 bg-line" /></p>}
                  {renderGroup(group.items)}
                </div>
              ))}
            </div>
          )}
        </section>

        {prefs.pane !== "none" && (
          <aside className="rounded-[26px] bg-surface p-4 shadow-md lg:sticky lg:top-4">
            {!current ? <p className="py-10 text-center text-sm text-gray-500">Select a file to see its {prefs.pane === "details" ? "details" : "preview"}.</p> : prefs.pane === "preview" ? (
              <div className="flex flex-col gap-3"><FilePreview key={current.id} file={current} compact /><p className="truncate text-sm font-semibold">{current.fileName}</p><div className="flex flex-wrap gap-2">{actions(current, true)}</div></div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="grid h-40 place-items-center overflow-hidden rounded-xl bg-surface-muted"><Thumb file={current} size={160} playable={false} /></div>
                <p className="break-all font-semibold">{current.fileName}</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
                  <dt className="text-gray-500">Type</dt><dd>{typeName(current)}</dd>
                  <dt className="text-gray-500">Size</dt><dd>{formatBytes(current.sizeBytes)}</dd>
                  <dt className="text-gray-500">Date modified</dt><dd>{formatDate(current.createdAt)}</dd>
                  <dt className="text-gray-500">Media type</dt><dd className="break-all">{current.mimeType}</dd>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={new URL(fileUrl(current), window.location.origin).href} iconOnly />
                  <DuplicateButton onClick={() => onDuplicate([current.id])} iconOnly />
                  <HideButton hidden={current.hidden} onClick={() => onHide([current.id], !current.hidden)} iconOnly />
                  <SaveButton href={fileUrl(current)} fileName={current.fileName} />
                  <DeleteButton fileName={current.fileName} onConfirm={() => remove([current.id])} />
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      <FileViewer files={shown} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} onDelete={(file) => { remove([file.id]); setViewer(null); }}
        onDuplicate={(file) => onDuplicate([file.id])} onToggleHidden={(file) => { onHide([file.id], !file.hidden); if (!file.hidden && !prefs.showHidden) setViewer(null); }} />
    </div>
  );
}
