"use client";

import { ExpenseIcon, gradientFor } from "@/lib/expenseIcons";

// Rounded-square gradient tile used for every category/account glyph across the module, with a glossy
// top-left highlight so it reads as raised. logoUrl (an uploaded account logo) takes over the whole tile.
export function Chip({ icon, color, logoUrl, size = 36 }: { icon: string; color: string; logoUrl?: string | null; size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl text-white shadow-[0_3px_10px_color-mix(in_oklab,var(--text)_18%,transparent)]"
      style={{ width: size, height: size, background: logoUrl ? undefined : gradientFor(color) }}
    >
      {logoUrl ? (
        <img src={logoUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        <>
          <span className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: "linear-gradient(160deg, rgba(255,255,255,.42), rgba(255,255,255,0) 55%)" }} />
          <span className="relative drop-shadow-[0_1px_1.5px_rgba(0,0,0,.3)]"><ExpenseIcon name={icon} size={Math.round(size * 0.52)} /></span>
        </>
      )}
    </span>
  );
}
