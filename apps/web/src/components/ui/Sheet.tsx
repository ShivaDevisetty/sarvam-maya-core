"use client";

import { animate, motion, useDragControls, useMotionValue, useReducedMotionConfig, type PanInfo } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from "react";
import { X } from "@/components/icons/lucide";
import { overlayStep } from "@/lib/motionState";
import { EASE_OUT } from "@/lib/motion";

// A dialog that's a bottom sheet on phones (drag its handle down, or tap outside, to close) and a centred card on wider
// screens. A floating layer (.liquid-glass), never stacked. Escape closes it too. However it closes, it leaves with a
// short exit (slides down on a phone, fades on a wider screen), at once with reduced motion; the page behind doesn't
// scroll while it's open. Its state is explicit (opening, open, closing: lib/motionState.ts, O05), and on a phone the
// drag also drives the backdrop's shade, so pulling the sheet down fades the page back in as it goes (O37). Pulled up,
// it gives a little and springs back (M05).
const PHONE = "(max-width: 639px)";
const CLOSE_DISTANCE = 120; // px dragged down
const CLOSE_SPEED = 600; // px/s flicked down

// Lets a sheet's own buttons (its ✕, a form's Cancel) close it with the exit, not by vanishing.
const SheetClose = createContext<(() => void) | null>(null);
export const useSheetClose = () => useContext(SheetClose);

// wide: a full-height sheet on phones and a large centred card on wider screens (Budget's add flow), whose children
// arrange their own scrolling. dirty (U23): the form inside has changes that aren't saved, so however the sheet is
// asked to close (a tap outside, Escape, a drag down, ✕ or Cancel) it first asks "Discard your changes?", and leaving
// or reloading the page asks the browser's own question. A save that succeeds closes it through onClose, unasked.
export function Sheet({ label, onClose, children, wide = false, dirty = false }: { label: string; onClose: () => void; children: React.ReactNode; wide?: boolean; dirty?: boolean }) {
  // Read on the first render, so a phone gets the slide-up rather than a centred card that jumps down. A sheet mounts
  // only after a tap, never in server HTML; the guard is for safety.
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia(PHONE).matches);
  const drag = useDragControls();
  const reduce = useReducedMotionConfig(); // the app's Animations setting or the device's
  const [phase, step] = useReducer(overlayStep, "opening");
  const leaving = phase === "closing";
  const [asking, setAskingState] = useState(false);
  const before = useRef<HTMLElement | null>(null); // where focus was when the question opened: it goes back there (T14)
  const setAsking = useCallback((on: boolean) => {
    if (on) before.current = document.activeElement as HTMLElement | null;
    setAskingState(on);
    if (!on) requestAnimationFrame(() => before.current?.focus());
  }, []);
  const leave = useCallback(() => {
    if (reduce) onClose();
    else step("close");
  }, [reduce, onClose]);
  const close = useCallback(() => {
    if (dirty) setAsking(true);
    else leave();
  }, [dirty, leave, setAsking]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  // O37: on a phone the finger's drag also drives the backdrop's shade (the sheet's own position stays framer's, as
  // before: binding one value to both the slide-in and the drag made some drags not take).
  const shade = useMotionValue(1);
  useEffect(() => {
    if (phone && leaving) { const run = animate(shade, 0, { duration: 0.2, ease: EASE_OUT }); return () => run.stop(); }
  }, [phone, leaving, shade]);

  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { if (asking) setAsking(false); else close(); } };
    window.addEventListener("keydown", onKey);
    return () => { query.removeEventListener("change", update); window.removeEventListener("keydown", onKey); };
  }, [close, asking, setAsking]);

  // If the exit is interrupted (a finger on the handle mid-exit), close anyway: an invisible backdrop would block the app.
  useEffect(() => {
    if (!leaving) return;
    const fallback = window.setTimeout(onClose, 400);
    return () => window.clearTimeout(fallback);
  }, [leaving, onClose]);

  // The page behind stays put: no wheel or finger scrolls it while the sheet is open. (Not touch-action on the
  // backdrop: Safari combines it with the sheet's own, which would stop the sheet's content scrolling.)
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = before; };
  }, []);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    // A flick carries on off the screen from where the finger let go, then closes.
    const away = info.offset.y > CLOSE_DISTANCE || info.velocity.y > CLOSE_SPEED;
    if (away) close();
    if (!away || dirty) animate(shade, 1, { duration: 0.2, ease: EASE_OUT }); // kept (or asked first): the page dims again
  };

  return (
    <SheetClose.Provider value={close}>
      <div className={`fixed inset-0 z-[60] grid ${phone ? "items-end" : "place-items-center p-4"}`}>
        {/* The dimmed backdrop: tap it to close. It fades out by opacity, which the GPU handles, as the sheet leaves. */}
        <motion.div
          aria-hidden
          onMouseDown={close}
          style={phone ? { opacity: shade } : undefined}
          className={`absolute inset-0 bg-black/40 ${phone ? "" : `transition-opacity duration-200 ease-out motion-reduce:transition-none ${leaving ? "opacity-0" : "opacity-100"}`}`}
        />
        <motion.section
          role="dialog"
          aria-modal="true"
          aria-label={label}
          data-state={phase}
          initial={phone ? { y: "100%" } : { opacity: 0, scale: 0.97 }}
          animate={leaving ? (phone ? { y: window.innerHeight } : { opacity: 0, scale: 0.97 }) : phone ? { y: 0 } : { opacity: 1, scale: 1 }}
          // Leaving is quicker than arriving: the person has already decided.
          transition={{ duration: leaving ? (phone ? 0.2 : 0.15) : 0.25, ease: [0.33, 1, 0.68, 1] }}
          onAnimationComplete={() => { if (leaving) { step("closed"); onClose(); } else step("opened"); }}
          drag={phone && !leaving ? "y" : false}
          dragListener={false}
          dragControls={drag}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.08, bottom: 0.6 }}
          onDrag={(_, info) => shade.set(Math.max(0, 1 - Math.max(0, info.offset.y) / 400))}
          onDragEnd={onDragEnd}
          className={
            phone
              ? `liquid-glass relative flex ${wide ? "h-[calc(100dvh-8px-var(--sx-safe-top))]" : "max-h-[90dvh]"} w-full flex-col rounded-t-card pb-[env(safe-area-inset-bottom,0px)]`
              : `liquid-glass relative flex ${wide ? "h-[min(760px,calc(100dvh-2rem))] max-w-[1040px]" : "max-h-[calc(100dvh-2rem)] max-w-md"} w-full flex-col rounded-card`
          }
        >
          {phone && (
            // The handle: drag it down to close. It owns the gesture, so the content below still scrolls.
            <div className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-3" onPointerDown={(e) => drag.start(e)} aria-hidden>
              <span className="h-1.5 w-10 rounded-full bg-line" />
            </div>
          )}
          <div className={wide ? "flex min-h-0 flex-1 flex-col [background:inherit]" : "flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-6 pt-3 sm:pt-6"} inert={asking || undefined}>{children}</div>
          {asking && <DiscardAsk onKeep={() => setAsking(false)} onDiscard={() => { setAsking(false); leave(); }} />}
        </motion.section>
      </div>
    </SheetClose.Provider>
  );
}

// The ✕ in a sheet's header: closes with the exit.
export function SheetCloseButton({ className = "" }: { className?: string }) {
  const close = useSheetClose();
  return (
    <button type="button" aria-label="Close" onClick={() => close?.()} className={className}>
      <X size={18} />
    </button>
  );
}

// U23: asked before a sheet with unsaved changes closes. Keep editing has the focus, so Enter or Escape keeps the work.
function DiscardAsk({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="sheet-discard-title" className="absolute inset-0 z-10 grid place-items-center rounded-card bg-surface/80 p-6">
      <div className="flex w-full max-w-xs flex-col gap-3 rounded-card bg-surface p-5 text-center shadow-card">
        <h2 id="sheet-discard-title" className="text-base font-semibold">Discard your changes?</h2>
        <p className="text-sm text-muted">What you typed here hasn&apos;t been saved.</p>
        <div className="flex flex-col gap-2">
          <button type="button" autoFocus onClick={onKeep} className="h-11 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">Keep editing</button>
          <button type="button" onClick={onDiscard} className="h-11 rounded-full bg-surface-muted px-5 text-sm font-semibold text-expense">Discard</button>
        </div>
      </div>
    </div>
  );
}
