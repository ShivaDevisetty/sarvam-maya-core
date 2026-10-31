"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AppIcon } from "@/components/icons/AppIcon";
import { quickAddFor } from "@/lib/admins";

// These pages have their own add button in the same corner, so this one sits above it (and above a member's Help button).
const PAGES_WITH_A_FAB = ["/calendar", "/contacts", "/expenses", "/fitness", "/identity", "/notes", "/trips"];

// Phones only: a + on every page that opens a sheet of quick actions. Budget is left out: Cashew has its own add button.
export function QuickAddFab({ role }: { role: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  if (pathname.startsWith("/budget")) return null;

  const lifted = PAGES_WITH_A_FAB.some((page) => pathname.startsWith(page));
  const bottom = !lifted ? "bottom-[calc(96px+env(safe-area-inset-bottom))]"
    : role === "MEMBER" ? "bottom-[calc(228px+env(safe-area-inset-bottom))]"
    : "bottom-[calc(168px+env(safe-area-inset-bottom))]";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Quick add"
        aria-haspopup="dialog"
        className={`fixed ${bottom} right-[18px] z-30 grid h-14 w-14 place-items-center rounded-full bg-container text-on-container shadow-sm transition-transform active:scale-95 md:hidden`}
      >
        <AppIcon name="add" size={26} />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div key="shade" className="fixed inset-0 z-40 bg-black/40 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              key="sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Quick add"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "tween", duration: 0.2, ease: "easeOut" }}
              className="liquid-glass fixed inset-x-0 bottom-0 z-50 rounded-t-3xl px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3 md:hidden"
            >
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-surface-muted" aria-hidden="true" />
              <h2 className="px-2 pb-2 text-base font-bold text-fg">Quick add</h2>
              <ul className="space-y-1">
                {quickAddFor(role).map((action, index) => (
                  <li key={action.route}>
                    <button
                      type="button"
                      autoFocus={index === 0}
                      onClick={() => {
                        router.push(action.route);
                        window.dispatchEvent(new CustomEvent(action.event));
                        setOpen(false);
                      }}
                      className="w-full rounded-2xl px-3 py-3.5 text-left text-base font-semibold text-fg hover:bg-surface-muted"
                    >
                      {action.label}
                    </button>
                  </li>
                ))}
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
