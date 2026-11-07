"use client";

import { motion, useDragControls, type PanInfo } from "framer-motion";
import { useEffect, useState } from "react";

// A dialog that's a bottom sheet on phones (drag its handle down, or tap outside, to close) and a centred card on wider
// screens. A floating layer (.liquid-glass), never stacked. Escape closes it too.
const PHONE = "(max-width: 639px)";
const CLOSE_DISTANCE = 120; // px dragged down
const CLOSE_SPEED = 600; // px/s flicked down

export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const [phone, setPhone] = useState(false);
  const drag = useDragControls();
  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { query.removeEventListener("change", update); window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > CLOSE_DISTANCE || info.velocity.y > CLOSE_SPEED) onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-[60] grid bg-black/40 ${phone ? "items-end" : "place-items-center p-4"}`}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-label={label}
        initial={phone ? { y: "100%" } : { opacity: 0, scale: 0.97 }}
        animate={phone ? { y: 0 } : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.33, 1, 0.68, 1] }}
        drag={phone ? "y" : false}
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={onDragEnd}
        className={
          phone
            ? "liquid-glass flex max-h-[90dvh] w-full flex-col rounded-t-card pb-[env(safe-area-inset-bottom,0px)]"
            : "liquid-glass flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col rounded-card"
        }
      >
        {phone && (
          // The handle: drag it down to close. It owns the gesture, so the content below still scrolls.
          <div className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-3" onPointerDown={(e) => drag.start(e)} aria-hidden>
            <span className="h-1.5 w-10 rounded-full bg-line" />
          </div>
        )}
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-6 pt-3 sm:pt-6">{children}</div>
      </motion.section>
    </div>
  );
}
