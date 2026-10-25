"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, Crop, ImageOff, Images, Minus, Plus, RotateCcw, X } from "@/components/icons/lucide";
import { HEIC_EXT, NO_BROWSER_VIEW } from "@/lib/fileKinds";
import { CENTRED, layout, MAX_ZOOM, parsePhoto, photoUrl, type Frame } from "@/lib/photoFrame";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import { fileUrl, type StoredFile } from "@/components/files/FilePreview";

// A photo for a round frame, chosen from Files › Photos and then adjusted (drag to position, zoom). The value is the
// photo's URL plus its framing (lib/photoFrame.ts), sent with the form through a hidden input named `name`.
export const photoValue = (file: StoredFile) => `/api/files/${file.id}?inline=1`;

const STAGE = 280; // px, the adjust circle
// Adjusting starts a little zoomed in: at 100% a photo exactly fills the circle one way (the width of a portrait
// photo), leaving nothing to slide that way. 130% gives room to move in every direction; the slider still goes to 100%.
const START_ZOOM = 1.3;
const withRoom = (frame: Frame): Frame => ({ ...frame, z: Math.max(frame.z, START_ZOOM) });

export function PhotoPicker({ name, defaultValue, initial, label = "Profile photo", shownWhere = "Sidebar", emptyText = "Not set" }: { name: string; defaultValue: string; initial: string; label?: string; shownWhere?: string; emptyText?: string }) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState<"pick" | "adjust" | null>(null);
  const [photos, setPhotos] = useState<StoredFile[] | null>(null);
  const [folder, setFolder] = useState<string>("all");
  const [draft, setDraft] = useState<{ src: string; frame: Frame } | null>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [value]);

  useEffect(() => {
    if (open !== "pick" || photos) return;
    fetch("/api/files?category=PHOTO").then((r) => (r.ok ? r.json() : [])).then((list: StoredFile[]) => setPhotos(list)).catch(() => setPhotos([]));
  }, [open, photos]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // iPhone HEIC and RAW photos can't be shown by a plain <img> in every browser, so they aren't offered.
  const usable = useMemo(() => (photos ?? []).filter((f) => !HEIC_EXT.test(f.fileName) && !NO_BROWSER_VIEW.test(f.fileName)), [photos]);
  const folders = useMemo(() => [...new Set(usable.map((f) => f.folder).filter(Boolean) as string[])].sort(), [usable]);
  const shown = usable.filter((f) => folder === "all" || (folder === "" ? !f.folder : f.folder === folder));
  const skipped = (photos?.length ?? 0) - usable.length;
  const current = value ? parsePhoto(value) : null;

  return (
    <div className="flex flex-col gap-1 text-sm sm:col-span-2">
      <span className="text-gray-500">{label}</span>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap items-center gap-4 rounded-card border border-line p-3">
        {value && !broken
          ? <FramedPhoto url={value} alt={`Current ${label.toLowerCase()}`} onError={() => setBroken(true)} className="h-16 w-16 ring-2 ring-line" />
          : <span className="grid h-16 w-16 place-items-center rounded-full bg-surface-muted text-xl font-semibold text-gray-500">{broken ? <ImageOff size={20} /> : initial}</span>}
        <div className="min-w-0 flex-1">
          <p className="font-medium">{value ? (broken ? "Photo unavailable" : "Photo set") : emptyText}</p>
          <p className="text-xs text-gray-500">{shownWhere}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setOpen("pick")} className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-sm"><Images size={16} />Select photo</button>
          {current && !broken && <button type="button" onClick={() => { setDraft({ ...current, frame: withRoom(current.frame) }); setOpen("adjust"); }} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-gray-600 hover:bg-surface-muted hover:text-fg"><Crop size={15} />Adjust</button>}
          {value && <button type="button" onClick={() => setValue("")} className="rounded-full px-3 py-2 text-sm font-medium text-gray-500 hover:bg-surface-muted hover:text-danger">Remove</button>}
        </div>
      </div>
      {value !== defaultValue && <p className="text-xs font-medium text-amber-800">Unsaved change. Select Save account to apply.</p>}

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => e.target === e.currentTarget && setOpen(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
            <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }} role="dialog" aria-modal="true" aria-label={open === "pick" ? `Select ${label.toLowerCase()}` : `Adjust ${label.toLowerCase()}`}
              className={`flex max-h-[90vh] w-full flex-col gap-4 rounded-[28px] liquid-glass p-5 sm:p-6 ${open === "pick" ? "max-w-3xl" : "max-w-md"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  {open === "adjust" && <button type="button" aria-label="Back to photos" onClick={() => setOpen("pick")} className="mt-0.5 rounded-full p-1.5 text-gray-500 hover:bg-surface-muted"><ArrowLeft size={17} /></button>}
                  <div><h2 className="text-xl font-bold">{open === "pick" ? "Select photo" : "Adjust photo"}</h2><p className="text-sm text-gray-500">{open === "pick" ? `Files › Photos${folders.length ? " and its folders" : ""}` : "Drag to position. Zoom with the slider or the mouse wheel."}</p></div>
                </div>
                <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="rounded-full bg-surface-muted p-2 text-gray-500"><X size={17} /></button>
              </div>

              {open === "pick" ? (
                <>
                  {folders.length > 0 && (
                    <div role="tablist" aria-label="Folder" className="flex flex-wrap gap-1 self-start rounded-xl bg-surface p-1 shadow-inner">
                      {[["all", "All"], ["", "Photos"], ...folders.map((f) => [f, f])].map(([key, text]) => (
                        <button key={key || "root"} type="button" role="tab" aria-selected={folder === key} onClick={() => setFolder(key)}
                          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${folder === key ? "bg-accent text-on-accent shadow-sm" : "text-gray-500 hover:text-fg"}`}>{text}</button>
                      ))}
                    </div>
                  )}
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    {photos === null ? <p className="py-10 text-center text-sm text-gray-500">Loading photos…</p>
                      : usable.length === 0 ? <p className="py-10 text-center text-sm text-gray-500">No photos yet. Add some in <Link href="/files?cat=PHOTO" className="font-medium text-accent">Files › Photos</Link>.</p>
                      : (
                        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                          {shown.map((f) => {
                            const v = photoValue(f);
                            const on = current?.src === v;
                            return (
                              <button key={f.id} type="button" title={f.fileName} aria-label={`Use ${f.fileName}`}
                                onClick={() => { setDraft({ src: v, frame: withRoom(on ? current!.frame : CENTRED) }); setOpen("adjust"); }}
                                className={`group relative aspect-square overflow-hidden rounded-2xl bg-surface-muted transition ${on ? "ring-4 ring-accent" : "hover:ring-2 hover:ring-accent/50"}`}>
                                <img src={fileUrl(f, true)} alt="" loading="lazy" className="h-full w-full object-cover" />
                                {on && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-accent text-on-accent shadow"><Check size={14} /></span>}
                                {f.folder && <span className="absolute inset-x-1 bottom-1 truncate rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">{f.folder}</span>}
                              </button>
                            );
                          })}
                        </div>
                      )}
                  </div>
                  {skipped > 0 && <p className="text-xs text-gray-500">{skipped} iPhone HEIC or RAW photo{skipped === 1 ? "" : "s"} not shown: save a JPG or PNG copy to use one.</p>}
                </>
              ) : draft && (
                <Adjuster draft={draft} onChange={(frame) => setDraft({ ...draft, frame })}
                  onCancel={() => setOpen(null)} onApply={() => { setValue(photoUrl(draft.src, draft.frame)); setOpen(null); }} />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// The adjust step: a large circle you drag the photo inside, a zoom slider, keyboard (arrows move, +/- zoom), Reset.
function Adjuster({ draft, onChange, onCancel, onApply }: { draft: { src: string; frame: Frame }; onChange: (frame: Frame) => void; onCancel: () => void; onApply: () => void }) {
  const [aspect, setAspect] = useState(1);
  const drag = useRef<{ px: number; py: number; frame: Frame } | null>(null);
  const { frame } = draft;
  useEffect(() => { const img = new Image(); img.onload = () => img.naturalHeight && setAspect(img.naturalWidth / img.naturalHeight); img.src = draft.src; }, [draft.src]);

  const clamp = (v: number) => Math.min(1, Math.max(-1, v));
  const set = (next: Partial<Frame>) => onChange({ z: Math.min(MAX_ZOOM, Math.max(1, next.z ?? frame.z)), x: clamp(next.x ?? frame.x), y: clamp(next.y ?? frame.y) });
  // How far (px) the photo can move each way at the zoom it had when the drag started.
  const free = (f: Frame) => { const b = layout(aspect, f); return { x: ((b.w - 100) / 2 / 100) * STAGE, y: ((b.h - 100) / 2 / 100) * STAGE }; };

  return (
    <div className="flex flex-col items-center gap-5">
      <div tabIndex={0} role="application" aria-label="Photo position. Drag, or use the arrow keys; plus and minus zoom."
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, frame }; }}
        onPointerMove={(e) => {
          const d = drag.current; if (!d) return;
          const room = free(d.frame);
          set({ x: room.x ? d.frame.x + (e.clientX - d.px) / room.x : 0, y: room.y ? d.frame.y + (e.clientY - d.py) / room.y : 0 });
        }}
        onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => set({ z: frame.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08) })}
        onKeyDown={(e) => {
          const step = 0.05;
          if (e.key === "ArrowLeft") set({ x: frame.x - step }); else if (e.key === "ArrowRight") set({ x: frame.x + step });
          else if (e.key === "ArrowUp") set({ y: frame.y - step }); else if (e.key === "ArrowDown") set({ y: frame.y + step });
          else if (e.key === "+" || e.key === "=") set({ z: frame.z + 0.1 }); else if (e.key === "-") set({ z: frame.z - 0.1 });
          else return;
          e.preventDefault();
        }}
        className="relative cursor-grab touch-none rounded-full outline-none ring-offset-4 focus-visible:ring-2 focus-visible:ring-accent active:cursor-grabbing"
        style={{ width: STAGE, height: STAGE, maxWidth: "70vw", maxHeight: "70vw" }}>
        <FramedPhoto url={draft.src} frame={frame} className="h-full w-full shadow-lg ring-4 ring-white/70" />
      </div>

      {/* A photo that exactly fills the circle one way can't move that way until it's zoomed in: say so. */}
      {(() => {
        const room = free(frame);
        const stuck = room.x < 1 && room.y < 1 ? "Zoom in to move the photo" : room.x < 1 ? "Zoom in to move left or right" : room.y < 1 ? "Zoom in to move up or down" : "";
        return stuck && <p role="status" className="-mt-2 text-xs text-gray-500">{stuck}</p>;
      })()}

      <div className="flex w-full max-w-xs items-center gap-3">
        <button type="button" aria-label="Zoom out" onClick={() => set({ z: frame.z - 0.1 })} className="rounded-full p-1.5 text-gray-500 hover:bg-surface-muted"><Minus size={16} /></button>
        <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={frame.z} onChange={(e) => set({ z: Number(e.target.value) })} aria-label="Zoom" className="flex-1 accent-[var(--accent)]" />
        <button type="button" aria-label="Zoom in" onClick={() => set({ z: frame.z + 0.1 })} className="rounded-full p-1.5 text-gray-500 hover:bg-surface-muted"><Plus size={16} /></button>
      </div>

      <div className="flex w-full items-center justify-between gap-2">
        <button type="button" onClick={() => onChange(CENTRED)} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-gray-500 hover:bg-surface-muted hover:text-fg"><RotateCcw size={15} />Reset</button>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-sm text-gray-500">Cancel</button>
          <button type="button" onClick={onApply} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent">Apply</button>
        </div>
      </div>
    </div>
  );
}
