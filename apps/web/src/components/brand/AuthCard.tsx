"use client";

import { motion, useReducedMotion } from "framer-motion";
import { SarvixStag, SarvixWordmark } from "@/components/brand/SarvixLockup";
import { pageEnter } from "@/lib/motion";
import { AuthIllustration } from "./AuthIllustration";

// Sign in and sign up (2026-11-22): one centred card, the illustration on the left (above the form on phones) and the
// page's form on the right under the stag and SARVIX CORE. Recovery keeps AuthShell.
export function AuthCard({ children }: { children: React.ReactNode }) {
  const still = useReducedMotion();
  return (
    <div className="flex min-h-dvh items-center justify-center sm:p-5 lg:p-6" style={{ background: "color-mix(in oklab, var(--accent) 7%, var(--bg))" }}>
      <div className="grid w-full max-w-[1140px] overflow-hidden bg-surface sm:rounded-card sm:shadow-card lg:grid-cols-[52%_48%]">
        <AuthIllustration />
        <main className="flex items-center justify-center px-6 pb-12 pt-9 sm:px-10 lg:px-12 lg:py-12">
          <motion.div className="w-full max-w-[415px]" {...(still ? {} : pageEnter)}>
            <span className="flex items-center gap-3">
              <SarvixStag size={64} />
              <SarvixWordmark large tagline={false} />
            </span>
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

// The fields both pages use: a bordered input with an icon on the left.
export const authField = "w-full rounded-xl border border-line bg-surface py-3.5 ps-11 pe-4 text-[15px] text-fg outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent";
export const authFieldIcon = "pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted";
export const authButton = "sx-press mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--btn-bg)] py-4 text-base font-semibold text-[var(--btn-fg)] shadow-card disabled:cursor-not-allowed disabled:opacity-60";
