"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import { roleCanOpen } from "@/lib/admins";
import { MODULES } from "@/lib/destinations";
import { DUR, EASE_OUT } from "@/lib/motion";

// The phone's Menu tab (ADR 0029, U05, U06): a full-screen grid of the eight modules, only those this account's role may
// open (the pages' APIs refuse the rest anyway). Tiles take a tint each; the whole tile is the target (M08).
const TINTS = ["bg-tint-mint", "bg-tint-lilac", "bg-tint-pink", "bg-tint-yellow", "bg-tint-peach"];

export function MenuGrid({ role, onClose, onNavigate }: { role: string; onClose: () => void; onNavigate: () => void }) {
  const reduced = useReducedMotion();
  const close = useRef<HTMLButtonElement>(null);
  const modules = MODULES.filter((m) => roleCanOpen(role, m.route));
  useEffect(() => {
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div role="dialog" aria-modal="true" aria-label="Menu" initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
      transition={{ duration: DUR.sheet / 1000, ease: EASE_OUT }}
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
          <motion.li key={m.id} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.tab / 1000, ease: EASE_OUT, delay: Math.min(i, DUR.staggerMax - 1) * (DUR.stagger / 1000) }}>
            <Link href={m.route} replace onClick={onNavigate} className="sx-press flex min-h-[124px] flex-col items-center justify-center gap-2 rounded-card bg-surface p-4 text-center shadow-card">
              <span className={`grid h-12 w-12 place-items-center rounded-2xl text-fg ${TINTS[i % TINTS.length]}`}><AppIcon name={m.icon as IconName} size={24} /></span>
              <span className="font-semibold">{m.label}</span>
              <span className="text-xs text-muted">{m.blurb}</span>
            </Link>
          </motion.li>
        ))}
      </ul>
    </motion.div>
  );
}
