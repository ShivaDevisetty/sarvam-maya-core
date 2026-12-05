"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { motion } from "framer-motion";
import { GripVertical, RotateCcw, X } from "@/components/icons/lucide";
import { AppIcon } from "@/components/icons/AppIcon";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { useDesktop } from "@/lib/useDesktop";
import { useDebouncedSave } from "@/lib/useDebouncedSave";
import { dateLocale } from "@/lib/displayState";
import { SPRING } from "@/lib/motion";
import { defaultHome, HOME_WIDGETS, moveWidget, placeNear, resizeWidget, showWidget, SIZES, sizeLabel, type HomeWidget, type WidgetId } from "@/lib/homeLayout";
import { HomeData, HomeRole, WIDGET_VIEWS } from "./widgets";

// Home ((dashboard)/dashboard/page.tsx; ADR 0018): this account's widgets in its own order and sizes, kept in
// User.preferences.home; a member's layout only ever holds the widgets their data allows (cleaned on the server). Customize shows a handle to drag each card (or arrows to move it), a size picker and a hide
// button; Add widget brings back hidden ones; Reset returns to the default. Cards flow through 3 columns on wide
// laptops, 2 on smaller ones and 1 on phones, so nothing overlaps and every size fits every screen.

const SPAN: Record<string, string> = { "1": "", "2": "md:col-span-2", "3": "md:col-span-2 xl:col-span-3" };
const title = (id: WidgetId) => HOME_WIDGETS.find((w) => w.id === id)!.title;

export function HomeBento({ name, role, initialLayout }: { name: string; role: string; initialLayout: HomeWidget[] }) {
  const desktop = useDesktop(); // laptops have the bell in the top bar
  const [cache] = useState(() => new Map());
  const [layout, setLayout] = useState(initialLayout);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [dragging, setDragging] = useState<WidgetId | null>(null);
  const beforeDrag = useRef<HomeWidget[] | null>(null); // the order to go back to if a drag is cancelled
  const [notice, setNotice] = useState("");
  const [greeting, setGreeting] = useState("Hello");
  const [today, setToday] = useState("");
  useEffect(() => {
    const now = new Date(); // after mount: the server's HTML doesn't depend on its clock or time zone
    const h = now.getHours();
    setGreeting(h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
    setToday(now.toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" }));
  }, []);

  // Saved shortly after each change, and right away when the page is hidden or closed (lib/useDebouncedSave.ts).
  const failed = () => setNotice("Couldn't save the layout. It's kept on this screen.");
  const saver = useDebouncedSave<HomeWidget[]>(400, (widgets, keepalive) =>
    fetch("/api/preferences/home", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ widgets }), keepalive })
      .then((r) => (r.ok ? setNotice("") : failed()), failed));
  const save = (next: HomeWidget[]) => { setLayout(next); saver.schedule(next); };
  const reset = async () => {
    setLayout(defaultHome(role));
    await saver.cancel(); // a save already on its way lands first, so it can't undo the reset
    const r = await fetch("/api/preferences/home", { method: "DELETE" }).catch(() => null);
    setNotice(r?.ok ? "Back to the default layout." : "Couldn't reset the saved layout.");
  };

  const shown = layout.filter((w) => w.visible);
  const hidden = layout.filter((w) => !w.visible);

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      {editing && (
        <>
          <button type="button" onClick={() => setAdding(true)} className="flex h-11 items-center gap-1.5 rounded-full bg-container px-4 text-sm font-bold text-on-container"><AppIcon name="add" size={18} />Add widget</button>
          <button type="button" onClick={reset} className="flex h-11 items-center gap-1.5 rounded-full bg-surface-muted px-4 text-sm font-bold"><RotateCcw size={16} />Reset</button>
        </>
      )}
      <button type="button" onClick={() => setEditing(!editing)} aria-pressed={editing}
        className={clsx("flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold", editing ? "bg-accent text-on-accent" : "bg-container text-on-container")}>
        {editing ? "Done" : <><AppIcon name="settings" size={16} />Customize</>}
      </button>
    </div>
  );

  return (
    <HomeRole.Provider value={role}><HomeData.Provider value={cache}>
      <div className="flex flex-col gap-4 px-4 pb-10 pt-[max(var(--sx-safe-top),1.5rem)] sm:px-6 md:pt-5">
        {/* Phones: the greeting and the bell; laptops: the page title (the bell is in the top bar). */}
        <header className="flex flex-wrap items-center gap-3">
          {/* Phones: the initial opens the left drawer of Search, Favorites, Recent and the account (ADR 0029, U07, U22). */}
          <button type="button" onClick={() => window.dispatchEvent(new Event("sx:drawer"))} aria-label="Open the menu: search, favorites, recent, account"
            className="sx-press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-container text-base font-bold text-on-container md:hidden">{[...name.trim()][0]?.toUpperCase() ?? "?"}</button>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted md:hidden">{greeting}</p>
            <h1 className="truncate text-xl font-bold md:hidden">{name}</h1>
            <h1 className="hidden text-[34px] font-semibold leading-tight md:block">{greeting}, {name.trim().split(/\s+/)[0]}</h1>
            {today && <p className="mt-1 hidden text-sm text-muted md:block">{today}</p>} {/* the delete test (P08): only the date told people something */}
          </div>
          {!desktop && <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface shadow-card md:hidden"><NotificationCenter /></span>}
          <div className="w-full md:w-auto">{toolbar}</div>
        </header>
        {editing && <p className="text-sm text-muted">Drag a card by its handle (or use the arrows), pick its size, or hide it. Changes save as you go.</p>}
        {notice && <p role="status" className="text-sm text-muted">{notice}</p>}

        <div className="grid grid-cols-1 gap-4 [grid-auto-flow:dense] md:grid-cols-2 xl:grid-cols-3">
          {shown.map((w, i) => {
            const View = WIDGET_VIEWS[w.id];
            return (
              // Moved with the arrows, dragged, resized or brought back, a card glides to its new place (O27, O28)
              // on the critically damped spring; with reduced motion it simply is there.
              <motion.div
                key={w.id}
                layout={dragging ? false : "position"} // still while a drag decides where it goes
                transition={SPRING}
                className={clsx("relative min-w-0", SPAN[String(w.w)], w.h === 2 && "md:row-span-2", editing && "rounded-card outline-dashed outline-2 outline-offset-2 outline-accent/50", dragging === w.id && "opacity-50")}
                onDragOver={editing && dragging ? (e) => {
                  e.preventDefault();
                  // The far half of a card (right on wide ones, lower on tall ones) drops after it, so a card can go last.
                  const r = e.currentTarget.getBoundingClientRect();
                  const after = r.width > r.height ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
                  setLayout((cur) => placeNear(cur, dragging, w.id, after));
                } : undefined}
                onDrop={editing ? (e) => { e.preventDefault(); beforeDrag.current = null; setDragging(null); save(layout); } : undefined}
              >
                {editing && (
                  <div className="absolute inset-x-2 top-2 z-10 flex items-center gap-1 rounded-full bg-surface/95 p-1 shadow-card">
                    <button type="button" draggable aria-label={`Drag ${title(w.id)} to move it`}
                      onDragStart={(e) => { beforeDrag.current = layout; setDragging(w.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", w.id); }}
                      onDragEnd={() => { setDragging(null); if (beforeDrag.current) { setLayout(beforeDrag.current); beforeDrag.current = null; } }}
                      className="hit-44 hidden h-9 w-9 shrink-0 cursor-grab place-items-center rounded-full text-muted hover:bg-surface-muted md:grid">
                      <GripVertical size={18} />
                    </button>
                    <span className="min-w-0 flex-1 truncate px-1 text-xs font-bold">{title(w.id)}</span>
                    <button type="button" onClick={() => save(moveWidget(layout, w.id, -1))} disabled={i === 0} aria-label={`Move ${title(w.id)} up`} className="hit-44 grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-surface-muted disabled:opacity-30"><AppIcon name="arrow-up" size={16} /></button>
                    <button type="button" onClick={() => save(moveWidget(layout, w.id, 1))} disabled={i === shown.length - 1} aria-label={`Move ${title(w.id)} down`} className="hit-44 grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-surface-muted disabled:opacity-30"><AppIcon name="arrow-down" size={16} /></button>
                    <label className="hidden shrink-0 md:block">
                      <span className="sr-only">Size of {title(w.id)}</span>
                      <select value={`${w.w}x${w.h}`} onChange={(e) => { const [nw, nh] = e.target.value.split("x").map(Number); save(resizeWidget(layout, w.id, nw as 1 | 2 | 3, nh as 1 | 2)); }}
                        className="h-9 rounded-full bg-container px-2 text-xs font-bold text-on-container">
                        {SIZES.map((s) => <option key={s.label} value={`${s.w}x${s.h}`}>{s.label}</option>)}
                      </select>
                    </label>
                    <button type="button" onClick={() => save(showWidget(layout, w.id, false))} aria-label={`Hide ${title(w.id)}`} className="hit-44 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-muted"><X size={16} /></button>
                  </div>
                )}
                {/* While customizing, the card underneath can't be clicked by accident. */}
                <div className={clsx("h-full", editing && "pointer-events-none select-none pt-12")} aria-hidden={editing || undefined} inert={editing || undefined}>
                  <View />
                </div>
              </motion.div>
            );
          })}
        </div>
        {!shown.length && (
          <div className="grid place-items-center gap-3 rounded-card bg-surface p-10 text-center shadow-card">
            <p className="text-sm text-muted">Every widget is hidden.</p>
            <button type="button" onClick={() => { setEditing(true); setAdding(true); }} className="h-11 rounded-full bg-accent px-5 text-sm font-bold text-on-accent">Add widget</button>
          </div>
        )}
      </div>

      {adding && (
        <Sheet label="Add widget" onClose={() => setAdding(false)}>
          <div className="flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <h2 className="flex-1 text-xl font-bold">Add widget</h2>
              <SheetCloseButton className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-muted" />
            </div>
            <p className="text-sm text-muted">Every module, as a card. Hidden cards wait here.</p>
            <ul className="flex flex-col divide-y divide-line">
              {[...shown, ...hidden].map((w) => {
                const meta = HOME_WIDGETS.find((x) => x.id === w.id)!;
                return (
                  <li key={w.id} className="flex min-h-12 items-center gap-3 py-1.5">
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{meta.title}</span><span className="block truncate text-xs text-muted">{meta.module} · {sizeLabel(w.w, w.h)}</span></span>
                    {w.visible ? <span className="shrink-0 text-xs font-semibold text-income">On Home</span> : (
                      <button type="button" onClick={() => save(showWidget(layout, w.id, true))} className="hit-44 h-9 shrink-0 rounded-full bg-accent px-4 text-xs font-bold text-on-accent">Add</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </Sheet>
      )}
    </HomeData.Provider></HomeRole.Provider>
  );
}
