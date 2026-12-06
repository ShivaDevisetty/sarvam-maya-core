"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import { Sheet, SheetCloseButton, useSheetClose } from "@/components/ui/Sheet";
import { roleCanOpen } from "@/lib/admins";
import { MODULES, type Destination } from "@/lib/destinations";
import { DUR, EASE_OUT } from "@/lib/motion";
import { openFromCard } from "@/lib/viewTransition";
import { toggleFavorite, useShortcuts } from "./shortcutsStore";

// The phone's Menu tab (ADR 0029, U05, U06): a full-screen grid of the eight modules, only those this account's role may
// open (the pages' APIs refuse the rest anyway). Tiles take a tint each; the whole tile is the target (M08). Hold a tile
// (half a second, without moving), right-click it or press the Menu key on it to peek (P06, I11, O25): what it is and
// what to do with it. A tap still opens it, and the same actions are on the page itself (☆).
const HOLD_MS = 500;
const TINTS = ["bg-tint-mint", "bg-tint-lilac", "bg-tint-pink", "bg-tint-yellow", "bg-tint-peach"];

export function MenuGrid({ role, onClose, onNavigate }: { role: string; onClose: () => void; onNavigate: () => void }) {
  const reduced = useReducedMotion();
  const close = useRef<HTMLButtonElement>(null);
  const modules = MODULES.filter((m) => roleCanOpen(role, m.route));
  const router = useRouter();
  const [peek, setPeek] = useState<Destination | null>(null);
  const hold = useRef<{ timer?: number; x: number; y: number; fired: boolean }>({ x: 0, y: 0, fired: false });
  const press = (m: Destination) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") return;
      window.clearTimeout(hold.current.timer);
      hold.current = { x: e.clientX, y: e.clientY, fired: false, timer: window.setTimeout(() => { hold.current.fired = true; navigator.vibrate?.(8); setPeek(m); }, HOLD_MS) };
    },
    onPointerMove: (e: React.PointerEvent) => { if (Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 10) window.clearTimeout(hold.current.timer); },
    onPointerUp: () => window.clearTimeout(hold.current.timer),
    onPointerCancel: () => window.clearTimeout(hold.current.timer),
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); window.clearTimeout(hold.current.timer); setPeek(m); },
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (hold.current.fired) { e.preventDefault(); hold.current.fired = false; return; }
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return onNavigate(); // a new tab or window: the browser's own
      // The tile grows into the page (O16); where it can't, the link navigates as usual.
      if (openFromCard(e.currentTarget, m.route, () => { router.replace(m.route); onNavigate(); })) e.preventDefault();
      else onNavigate();
    },
  });
  useEffect(() => {
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !document.querySelector("[role=dialog][data-state]")) onClose(); }; // a peek closes first
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div role="dialog" aria-modal="true" aria-label="Menu" initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0, transition: { duration: DUR.press / 1000 } } : { opacity: 0, y: 16, transition: { duration: (DUR.tab * 0.7) / 1000, ease: EASE_OUT } }}
      transition={{ duration: DUR.tab / 1000, ease: EASE_OUT }}
      className="fixed inset-0 z-[44] overflow-y-auto bg-[var(--bg)] [background-image:var(--sx-wash)] px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[calc(var(--sx-safe-top)+1rem)] md:hidden">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[28px] font-semibold">Menu</h2>
        <button ref={close} type="button" onClick={onClose} aria-label="Close the menu" className="grid h-11 w-11 place-items-center rounded-full bg-surface text-fg shadow-sm">
          <AppIcon name="close" size={22} />
        </button>
      </div>
      <p className="mb-3 text-sm text-muted">Explore more of SARVIX</p>
      <ul className="grid grid-cols-2 gap-3">
        {modules.map((m, i) => (
          <li key={m.id}>
            <Link href={m.route} replace {...press(m)} className="sx-press sx-peek flex min-h-[124px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-4 text-center shadow-card">
              <span className={`grid h-12 w-12 place-items-center rounded-2xl text-fg ${TINTS[i % TINTS.length]}`}><AppIcon name={m.icon as IconName} size={24} module /></span>
              <span className="font-semibold">{m.label}</span>
              <span className="text-xs text-muted">{m.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
      {/* On the page itself: the grid moves while it enters, and a fixed sheet inside a moving layer would move with it. */}
      {peek && createPortal(<Sheet label={`${peek.label}: peek`} onClose={() => setPeek(null)}><Peek item={peek} tint={TINTS[modules.indexOf(peek) % TINTS.length]} onNavigate={onNavigate} /></Sheet>, document.body)}
    </motion.div>
  );
}

// The peek: the place, its line, and Open or add to (or remove from) Favorites.
function Peek({ item, tint, onNavigate }: { item: Destination; tint: string; onNavigate: () => void }) {
  const close = useSheetClose();
  const { favorites } = useShortcuts();
  const on = favorites.some((f) => f.route === item.route);
  const [note, setNote] = useState("");
  const action = "flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-3 text-start font-semibold hover:bg-surface-muted";
  return (
    <>
      <div className="flex items-center gap-3">
        <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-fg ${tint}`}><AppIcon name={item.icon as IconName} size={28} module /></span>
        <span className="min-w-0 flex-1"><span className="block text-xl font-semibold">{item.label}</span><span className="block text-sm text-muted">{item.blurb}</span></span>
        <SheetCloseButton className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-muted" />
      </div>
      <Link href={item.route} replace onClick={onNavigate} className={action}><AppIcon name="arrow-right" size={20} />Open</Link>
      <button type="button" className={action} onClick={async () => {
        const r = await toggleFavorite({ route: item.route, label: item.label });
        if (r === "full" || r === "failed") setNote(r === "full" ? "Favorites is full (12). Remove one first." : "Couldn't save that. Try again.");
        else close?.();
      }}>
        <AppIcon name="star" size={20} className={on ? "text-accent-text" : undefined} />{on ? "Remove from Favorites" : "Add to Favorites"}
      </button>
      {note && <p role="status" className="px-3 text-sm text-expense">{note}</p>}
    </>
  );
}
