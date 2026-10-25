"use client";

import { ExpenseIcon } from "@/lib/expenseIcons";

// Cashew's category icon, used for every category and account across the module: the picture (or emoji) on a rounded
// square in a pastel of the colour (globals.css .cat-tile). logoUrl (an uploaded account logo) takes over the tile.
export function Chip({ icon, color, logoUrl, size = 36 }: { icon: string; color: string; logoUrl?: string | null; size?: number }) {
  return (
    <span
      className="cat-tile relative inline-flex shrink-0 items-center justify-center overflow-hidden text-fg"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), "--cat": color } as React.CSSProperties}
    >
      {logoUrl ? (
        <img src={logoUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        <ExpenseIcon name={icon} size={Math.round(size * 0.6)} />
      )}
    </span>
  );
}
