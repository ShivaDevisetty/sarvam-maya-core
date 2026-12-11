"use client";

import { motion } from "framer-motion";
import { SarvixMark } from "@/components/brand/SarvixLockup";
import { AppIcon } from "@/components/icons/AppIcon";

// The sign-in and sign-up pages' left panel (AuthCard.tsx, 2026-11-22): overlapping example cards that float together, an orb, and a caption, on
// an accent wash. Everything is decorative (aria-hidden) and drawn from the scheme tokens, so it follows the five
// accents and dark mode. The figures are illustrations, not anyone's data.
const tint = (amount: number, color = "var(--accent)") => `color-mix(in oklab, ${color} ${amount}%, var(--surface))`;
const ease = [0.22, 1, 0.36, 1] as const;
const LINE = "M0 110 C22 105 26 99 44 103 S70 113 83 98 S110 89 127 98 S151 92 163 86 S192 88 210 77 S237 88 254 71 S282 78 299 66 S331 78 344 44 L358 32";

export function AuthIllustration() {
  // Cards rise in turn once, then the group drifts gently. Under reduced motion AuthCard's MotionConfig skips the rise
  // and the drift (they fade in, then stay still); the props are the same on the server and in the browser.
  const rise = (order: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, delay: 0.15 + order * 0.08, ease } });
  const drift = (seconds: number, delay = 0) => ({ animate: { y: [0, -8, 0] }, transition: { duration: seconds, delay, ease: "easeInOut" as const, repeat: Infinity } });
  const card = "absolute rounded-2xl bg-surface text-fg shadow-card";

  return (
    <section aria-hidden="true" className="relative min-h-[380px] overflow-hidden sm:min-h-[440px] lg:min-h-[700px]"
      style={{ background: `linear-gradient(160deg, ${tint(8)} 0%, ${tint(30)} 58%, ${tint(24, "var(--accent-2)")} 100%)` }}>
      <SarvixMark size={56} className="absolute start-4 top-4 lg:start-5 lg:top-5" />

      {/* The cards are laid out at 520 x 430 and scaled to the panel. */}
      <div className="absolute left-1/2 top-10 h-[430px] w-[520px] origin-top -translate-x-1/2 scale-[0.56] sm:top-12 sm:scale-[0.66] lg:top-[9%] lg:scale-[0.86] xl:scale-100">
        <motion.div className="absolute inset-0" {...drift(6.5)}>
          <motion.div className={`${card} start-[64px] top-[58px] z-[1] w-[380px] p-5 pb-0`} {...rise(0)}>
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-fg text-surface"><AppIcon name="wallet" size={16} /></span>
              Net worth
              <span className="ms-auto rounded-full bg-surface-muted px-2.5 py-1 text-xs text-muted">This month</span>
            </div>
            <p className="mt-4 flex items-center gap-2.5 text-[34px] font-semibold tabular-nums tracking-tight">
              $48,290.50
              <span className="flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold text-income" style={{ background: tint(16, "var(--income)") }}>
                <AppIcon name="arrow-up" size={12} />12.4%
              </span>
            </p>
            <svg viewBox="0 0 360 125" preserveAspectRatio="none" className="mt-2 block h-[110px] w-full">
              <defs>
                <linearGradient id="login-chart-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="var(--accent)" stopOpacity="0.28" />
                  <stop offset="1" stopColor="var(--accent)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={`${LINE} L358 125 L0 125 Z`} fill="url(#login-chart-fill)" />
              <motion.path d={LINE} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, delay: 0.35, ease }} />
              <circle cx="358" cy="32" r="8" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2" />
              <circle cx="358" cy="32" r="4" fill="var(--accent)" />
            </svg>
          </motion.div>

          <motion.div className={`${card} start-[238px] top-0 z-[3] flex w-[282px] items-center gap-3 px-4 py-3.5`} {...rise(1)}>
            <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold" style={{ background: tint(34), color: "var(--on-container)" }}>
              NW
              <span className="absolute -bottom-0.5 -end-0.5 grid h-4 w-4 place-items-center rounded-full bg-income text-surface ring-2 ring-surface"><AppIcon name="check" size={10} /></span>
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-sm font-semibold">Salary received</span>
              <span className="block text-xs text-muted">From Northwind</span>
            </span>
            <span className="text-sm font-semibold tabular-nums">$5,400.00</span>
          </motion.div>

          <motion.div className={`${card} start-0 top-[296px] z-[4] flex items-center gap-3.5 px-4 py-3.5`} {...rise(2)}>
            <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90">
              <circle cx="22" cy="22" r="18" fill="none" stroke="var(--line)" strokeWidth="5" />
              <circle cx="22" cy="22" r="18" fill="none" stroke="var(--income)" strokeWidth="5" strokeLinecap="round" pathLength="100" strokeDasharray="98.6 100" />
            </svg>
            <span className="leading-tight">
              <span className="block text-xl font-semibold tabular-nums">98.6%</span>
              <span className="block text-xs text-muted">Bills paid on time</span>
            </span>
          </motion.div>

          <motion.div className={`${card} start-[300px] top-[358px] z-[4] flex items-center gap-2.5 rounded-full py-2 ps-2 pe-5 text-sm font-semibold`} {...rise(3)}>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-on-accent"><AppIcon name="bill" size={15} /></span>
            Budget on track
          </motion.div>
        </motion.div>
      </div>

      {/* The orb keeps the design's own blue and violet (theme/sarvix.css .sx-login-orb), whatever the accent. */}
      <motion.span className="sx-login-orb absolute bottom-[9%] end-[7%] hidden h-24 w-24 rounded-full lg:block" {...drift(4.5, 0.6)}>
        <span className="absolute start-[30%] top-[31%] flex gap-[21px]">
          <span className="sx-login-orb-eye block h-[23px] w-2 rounded-full" />
          <span className="sx-login-orb-eye block h-[23px] w-2 rounded-full" />
        </span>
        <span className="sx-login-orb-smile absolute start-[42%] top-[63%] h-[11px] w-[23px]" />
      </motion.span>

      <div className="absolute bottom-5 start-5 end-5 lg:bottom-[6%] lg:start-[7%]">
        <p className="text-sm text-fg">You can easily</p>
        <p className="mt-1 max-w-[440px] text-[22px] font-semibold leading-tight text-fg sm:text-[26px] lg:max-w-[360px] lg:text-[34px]">Manage your money, plans and papers in one place.</p>
      </div>
    </section>
  );
}
