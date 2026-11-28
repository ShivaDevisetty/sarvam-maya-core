"use client";

import { ExpenseIcon } from "@/lib/expenseIcons";
import type { CategoryShape } from "@/lib/categoryLook";

// Sarvix's category icon, used for every category and account across the module: the picture (or emoji) on a rounded
// square in a pastel of the colour (globals.css .cat-tile). logoUrl (an uploaded account logo) takes over the tile.
// round: Sarvix's circle (transaction rows, goal and loan badges) instead of the rounded square. A background shape
// chosen in Settings › Appearance › Category icons replaces both (theme/sarvix.css, data-cat-shape).
// shape: draw this tile in one shape whatever the setting is (Settings' shape swatches).
export function Chip({ icon, color, logoUrl, size = 36, round = false, shape }: { icon: string; color: string; logoUrl?: string | null; size?: number; round?: boolean; shape?: CategoryShape }) {
  return (
    <span
      data-logo={logoUrl ? "" : undefined}
      data-shape={shape}
      className="cat-tile relative inline-flex shrink-0 items-center justify-center overflow-hidden text-fg"
      style={{ width: size, height: size, "--tile-radius": `${round || logoUrl ? 9999 : Math.round(size * 0.3)}px`, "--cat": color } as React.CSSProperties}
    >
      {logoUrl ? (
        <img src={logoUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        <ExpenseIcon name={icon} size={Math.round(size * 0.6)} />
      )}
    </span>
  );
}
