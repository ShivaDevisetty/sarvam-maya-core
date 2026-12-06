"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowDownUp, Check, ChevronDown, ChevronRight, MoreHorizontal, Search } from "@/components/icons/lucide";
import { KIND_ACCEPT, KIND_LABEL, NO_BROWSER_VIEW, extensionOf, type FileKind } from "@/lib/fileKinds";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Fab } from "@/components/ui/Fab";
import { FilesTabs } from "./FilesTabs";
import { LookBadge } from "@/components/ui/LookBadge";
import type { RECORDS } from "@/lib/moduleFolders";
import { FolderIcon } from "./FolderIcon";
import { PhotoIcon } from "./PhotoIcon";
import { VideoIcon } from "./VideoIcon";
import { ZipIcon } from "./ZipIcon";
import { CopyButton, DeleteButton, DropZone, DuplicateButton, HideButton, SaveButton } from "./FxButtons";
import { FileViewer, SmartImage, fileUrl, formatBytes, formatDate, isImage, type StoredFile } from "./FilePreview";

// ---- Sort and layout, remembered per shelf in this browser ----
type SortKey = "name" | "date" | "type" | "size";
type GroupKey = "none" | "type" | "date" | "size";
type ViewKey = "grid" | "list";
type Prefs = { sort: SortKey; dir: "asc" | "desc"; group: GroupKey; view: ViewKey; showExt: boolean; checkboxes: boolean; showHidden: boolean };
const DEFAULTS = (kind: FileKind): Prefs => ({ sort: "date", dir: "desc", group: "none", view: kind === "PHOTO" || kind === "VIDEO" ? "grid" : "list", showExt: true, checkboxes: false, showHidden: false });
// Saved before Files had just Grid and List (Explorer's eight views and its panes): icons and tiles became Grid, the rest List.
const viewOf = (saved: unknown, kind: FileKind): ViewKey => (saved === "grid" || saved === "list" ? saved : ["xl", "lg", "md", "tiles", "content"].includes(saved as string) ? "grid" : saved ? "list" : DEFAULTS(kind).view);

function usePrefs(kind: FileKind): [Prefs, (patch: Partial<Prefs>) => void] {
  const key = `files.view.${kind}`;
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS(kind));
  useEffect(() => { try { const saved = localStorage.getItem(key); const parsed = saved ? JSON.parse(saved) : {}; setPrefs({ ...DEFAULTS(kind), ...parsed, view: viewOf(parsed.view, kind) }); } catch { setPrefs(DEFAULTS(kind)); } }, [key, kind]);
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
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none" stroke="currentColor" strokeWidth="1.6" className="text-muted" aria-hidden><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>
      {ext && size >= 32 && <span className="absolute bottom-[14%] rounded px-1 text-[9px] font-bold uppercase text-white" style={{ background: GLYPH[ext] ?? "var(--accent)" }}>{ext.slice(0, 4)}</span>}
    </span>
  );
}

// Thumbnail: real image for photos, a playable video where there's room (videos play in place), a glyph otherwise.
// HEIC photos are converted in the browser when needed; formats no browser can show get a glyph.
// `shared`: the main grid's photo carries a layoutId, so opening it zooms the photo into the viewer (framer-motion
// shared layout). Only one thumbnail per file may have it, so the list's small icons don't.
function Thumb({ file, size, playable, shared = false }: { file: StoredFile; size: number; playable: boolean; shared?: boolean }) {
  if (NO_BROWSER_VIEW.test(file.fileName)) return <FileGlyph file={file} size={size} />;
  if (isImage(file) && shared) return <motion.div layoutId={`photo-${file.id}`} className="h-full w-full"><SmartImage file={file} lazy thumb={size <= 400} className="h-full w-full rounded-xl object-cover" style={{ maxHeight: size }} fallback={<FileGlyph file={file} size={size} />} /></motion.div>;
  if (isImage(file)) return <SmartImage file={file} lazy thumb={size <= 400} className="h-full w-full rounded-xl object-cover" style={{ maxHeight: size }} fallback={<FileGlyph file={file} size={size} />} />;
  if (file.category === "VIDEO" && playable) return <video src={fileUrl(file, true)} controls preload="metadata" className="h-full w-full rounded-xl bg-black object-contain" style={{ maxHeight: size }} onClick={(event) => event.stopPropagation()} />;
  if (file.category === "VIDEO") return <span className="grid place-items-center" style={{ width: size, height: size }}><VideoIcon iconOnly size="xs" /></span>;
  return <FileGlyph file={file} size={size} />;
}

// ---- The Sort menu ----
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
      {open && <div role="menu" className="liquid-glass absolute end-0 z-40 mt-2 max-h-[70vh] w-64 overflow-auto rounded-2xl p-1.5 text-sm">{children(() => setOpen(false))}</div>}
    </div>
  );
}
function Item({ checked, onClick, children, role = "menuitemradio" }: { checked?: boolean; onClick: () => void; children: ReactNode; role?: "menuitemradio" | "menuitemcheckbox" | "menuitem" }) {
  return (
    <button type="button" role={role} aria-checked={role === "menuitem" ? undefined : Boolean(checked)} onClick={onClick} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-start hover:bg-accent-soft">
      <span className="grid w-4 place-items-center">{checked && <Check size={14} className="text-accent" />}</span>{children}
    </button>
  );
}
function Sub({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-start hover:bg-accent-soft">
        <span className="w-4" />{label}<ChevronRight size={14} className={`ms-auto transition ${open ? "rotate-90" : ""}`} />
      </button>
      {open && <div className="ms-4 border-s border-line ps-1">{children}</div>}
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
        <span role="menu" className="liquid-glass absolute end-0 top-full z-30 mt-1.5 flex w-max flex-col gap-1.5 rounded-2xl p-2" onClick={(event) => event.stopPropagation()}>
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

  const checkedFiles = shown.filter((file) => checked.has(file.id));
  const open = (file: StoredFile) => setViewer(shown.findIndex((f) => f.id === file.id));
  const activate = (file: StoredFile) => { setSelected(file.id); open(file); };
  const toggle = (id: string) => setChecked((set) => { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const remove = (ids: string[]) => { onDelete(ids); setChecked((set) => { const next = new Set(set); ids.forEach((id) => next.delete(id)); return next; }); if (selected && ids.includes(selected)) setSelected(null); };
  function saveAll() { for (const file of checkedFiles) { const a = document.createElement("a"); a.href = fileUrl(file); a.download = file.fileName; a.click(); } }

  const actions = (file: StoredFile) => (
    <span className="file-actions flex shrink-0 gap-1.5" onClick={(event) => event.stopPropagation()}>
      <SaveButton href={fileUrl(file)} fileName={file.fileName} iconOnly />
      <DeleteButton fileName={file.fileName} onConfirm={() => remove([file.id])} iconOnly />
      <MoreMenu file={file} onDuplicate={() => onDuplicate([file.id])} onToggleHidden={() => onHide([file.id], !file.hidden)} />
    </span>
  );
  const box = (file: StoredFile) => prefs.checkboxes && (
    <input type="checkbox" checked={checked.has(file.id)} onChange={() => toggle(file.id)} onClick={(event) => event.stopPropagation()} aria-label={`Select ${file.fileName}`} className="h-4 w-4 shrink-0 accent-[var(--accent)]" />
  );
  const itemProps = (file: StoredFile) => ({
    "data-selected": selected === file.id, "data-hidden": file.hidden, tabIndex: 0,
    onClick: () => activate(file),
    onKeyDown: (event: React.KeyboardEvent) => { if (event.key === "Enter") open(file); if (event.key === "Delete" && window.confirm(`Move "${file.fileName}" to the Trash?`)) remove([file.id]); },
    className: `file-item group cursor-pointer outline-none transition ${selected === file.id ? "ring-2 ring-accent" : ""}`,
  });

  function renderGroup(items: StoredFile[]) {
    if (prefs.view === "grid") {
      return (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(170px,100%),1fr))]">
          {items.map((file) => (
            <div key={file.id} {...itemProps(file)} className={`${itemProps(file).className} flex flex-col gap-2 rounded-card bg-surface p-2.5 shadow-card`}>
              <div className="relative grid h-[150px] place-items-center overflow-hidden rounded-2xl bg-surface-muted">
                <Thumb file={file} size={150} playable shared />
                {prefs.checkboxes && <span className="absolute start-2 top-2">{box(file)}</span>}
              </div>
              <div className="flex items-center gap-2 px-1">
                <span className="min-w-0 flex-1"><span className="line-clamp-2 break-all text-[13px] font-semibold" title={file.fileName}>{displayName(file, prefs.showExt)}</span><span className="block text-xs text-muted">{formatBytes(file.sizeBytes)} · {formatDate(file.createdAt)}</span></span>
                {actions(file)}
              </div>
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="overflow-hidden rounded-card bg-surface shadow-card">
        {items.map((file) => (
          <div key={file.id} {...itemProps(file)} className={`${itemProps(file).className} flex items-center gap-3 border-line px-3 py-2.5 hover:bg-surface-muted [&:not(:first-child)]:border-t`}>
            {box(file)}<span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-muted"><Thumb file={file} size={44} playable={false} /></span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold" title={file.fileName}>{displayName(file, prefs.showExt)}</span><span className="block truncate text-xs text-muted">{typeName(file)} · {formatBytes(file.sizeBytes)} · {formatDate(file.createdAt)}</span></span>
            {actions(file)}
          </div>
        ))}
      </div>
    );
  }

  const pillClass = (on: boolean) => `flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${on ? "bg-container text-on-container" : "bg-surface text-fg shadow-card"}`;
  return (
    <div className="flex flex-col">
      {folder || record ? (
        <PageHeader
          back={folder && !record ? { href: `/files?cat=${kind}`, label: `Back to ${label}` } : { href: "/files?view=records", label: "Back to Records" }}
          title={record?.label ?? folder ?? label}
          subtitle={`Files › ${record ? "Records" : label} · ${files.length} ${files.length === 1 ? "item" : "items"}${hiddenCount ? ` · ${hiddenCount} hidden` : ""}`}
        />
      ) : <PageHeader title="Files" />}
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-5 pb-28 sm:p-8">
      {!folder && !record && <FilesTabs value={kind} />}

      {/* Search, then sort, layout, select and hidden */}
      <label className="flex h-11 items-center gap-2 rounded-card bg-surface-muted px-4 text-sm">
        <Search size={16} className="text-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${label.toLowerCase()}`} aria-label={`Search ${label.toLowerCase()}`} className="w-full bg-transparent text-base !shadow-none outline-none lg:text-sm" />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented<ViewKey> label="Layout" value={prefs.view} onChange={(view) => setPrefs({ view })} options={[{ value: "grid", label: "Grid" }, { value: "list", label: "List" }]} />
        <Menu label="Sort" icon={<ArrowDownUp size={14} />}>
          {(close) => (<>
            {([["date", "Date added"], ["name", "Name"], ["type", "Type"], ["size", "Size"]] as [SortKey, string][]).map(([k, t]) => <Item key={k} checked={prefs.sort === k} onClick={() => { setPrefs({ sort: k }); close(); }}>{t}</Item>)}
            <Rule />
            <Item checked={prefs.dir === "desc"} onClick={() => { setPrefs({ dir: "desc" }); close(); }}>{prefs.sort === "date" ? "Newest first" : prefs.sort === "size" ? "Largest first" : "Z to A"}</Item>
            <Item checked={prefs.dir === "asc"} onClick={() => { setPrefs({ dir: "asc" }); close(); }}>{prefs.sort === "date" ? "Oldest first" : prefs.sort === "size" ? "Smallest first" : "A to Z"}</Item>
            <Rule />
            <Sub label="Group by">
              {([["none", "No groups"], ["type", "Type"], ["date", "Date added"], ["size", "Size"]] as [GroupKey, string][]).map(([k, t]) => <Item key={k} checked={prefs.group === k} onClick={() => { setPrefs({ group: k }); close(); }}>{t}</Item>)}
            </Sub>
            <Item role="menuitemcheckbox" checked={prefs.showExt} onClick={() => setPrefs({ showExt: !prefs.showExt })}>Show file extensions</Item>
          </>)}
        </Menu>
        <button type="button" aria-pressed={prefs.checkboxes} onClick={() => setPrefs({ checkboxes: !prefs.checkboxes })} className={pillClass(prefs.checkboxes)}><Check size={14} />Select</button>
        {hiddenCount > 0 && <button type="button" aria-pressed={prefs.showHidden} onClick={() => setPrefs({ showHidden: !prefs.showHidden })} className={pillClass(prefs.showHidden)}>Hidden · {hiddenCount}</button>}
      </div>

      {/* Upload: files dropped or browsed here are saved only in this category */}
      <input ref={input} type="file" multiple accept={KIND_ACCEPT[kind]} className="hidden" onChange={(event) => { if (event.target.files?.length) onUpload(Array.from(event.target.files), kind); event.target.value = ""; }} />
      {record ? (
        <p className="rounded-card bg-surface-muted px-4 py-3 text-sm text-muted">
          {record.description}. These files come from <Link href={record.href} className="font-semibold text-accent hover:underline">{record.module}</Link>: add new ones there so they stay linked to their entry. Deleting one here moves it to the Trash.
        </p>
      ) : (
        <div className="max-sm:hidden">
          <DropZone busy={busy} onBrowse={() => input.current?.click()} onFiles={(list) => onUpload(Array.from(list), kind)}
            title={folder ? `Upload ${label.toLowerCase()} to ${folder}: drag and drop, or browse` : `Upload ${label.toLowerCase()}: drag and drop, or browse`} hint={`${label} only · several at once ${maxMb ? ` · up to ${maxMb} MB each` : ""}`} />
        </div>
      )}

      {/* Folders in this shelf (e.g. My IDs, filled from that module) */}
      {!folder && folders.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {folders.map((f) => (
            <Link key={f.name} href={`/files?cat=${kind}&folder=${encodeURIComponent(f.name)}`} className="flex items-center gap-3 rounded-card bg-surface py-2.5 ps-3 pe-5 shadow-card hover:bg-surface-muted">
              <LookBadge kind="file-folder" lookKey={`${kind}/${f.name}`} name={f.name} size={40} />
              <span><span className="block text-sm font-semibold">{f.name}</span><span className="text-xs text-muted">{f.count} {f.count === 1 ? "item" : "items"}</span></span>
            </Link>
          ))}
        </div>
      )}

      {/* Bulk actions when Select is on */}
      {prefs.checkboxes && checkedFiles.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-card bg-surface p-2.5 ps-4 text-sm shadow-card">
          <span className="font-semibold">{checkedFiles.length} selected</span>
          <button type="button" onClick={() => setChecked(new Set())} className="text-xs text-accent">Clear</button>
          <span className="flex-1" />
          <button type="button" onClick={saveAll} className="fx-btn fx-save"><span>Save all</span></button>
          <button type="button" onClick={() => onDuplicate(checkedFiles.map((f) => f.id))} className="fx-btn fx-dup"><span>Duplicate</span></button>
          <button type="button" onClick={() => onHide(checkedFiles.map((f) => f.id), !checkedFiles.every((f) => f.hidden))} className="fx-btn fx-hide"><span>{checkedFiles.every((f) => f.hidden) ? "Unhide" : "Hide"}</span></button>
          <button type="button" onClick={() => { if (window.confirm(`Move ${checkedFiles.length} files to the Trash? They can be restored from Settings > Data & Storage.`)) remove(checkedFiles.map((f) => f.id)); }} className="fx-btn fx-delete"><span>Delete all</span></button>
        </div>
      )}

      {files.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-card bg-surface py-12 text-center shadow-card">
          <KindIcon kind={kind} />
          <p className="text-sm font-medium">{folder ? `${folder} is empty.` : folders.length ? `No loose ${label.toLowerCase()} here. Open a folder above.` : record ? "Nothing here yet." : EMPTY[kind]}</p>
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-card bg-surface py-10 text-center text-sm text-muted shadow-card">{query ? <>Nothing matches &ldquo;{query}&rdquo;.</> : <>Everything here is hidden. Tap Hidden to see it.</>}</p>
      ) : (
        <div className="flex flex-col gap-5">
          {groups.map((group) => (
            <div key={group.name || "all"}>
              {group.name && <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-accent">{group.name} <span className="text-muted">({group.items.length})</span><span className="h-px flex-1 bg-line" /></p>}
              {renderGroup(group.items)}
            </div>
          ))}
        </div>
      )}

      <FileViewer files={shown} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} onDelete={(file) => { remove([file.id]); setViewer(null); }}
        onDuplicate={(file) => onDuplicate([file.id])} onToggleHidden={(file) => { onHide([file.id], !file.hidden); if (!file.hidden && !prefs.showHidden) setViewer(null); }} />
      </div>
      {!record && <Fab label={`Add ${label.toLowerCase()}`} tone="inverse" onClick={() => input.current?.click()} spacer={false} />}
    </div>
  );
}
