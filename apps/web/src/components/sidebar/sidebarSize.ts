// The laptop sidebar's width (ADR 0018): dragged anywhere from 200 to 320 px, or folded to the 72 px icon rail
// (the arrow button or Ctrl+B; let go below 140 px and it snaps to the rail). Kept in User.preferences.sidebarSize.
// No "@/" imports: navLayout.check.ts runs this under plain ts-node.

export const SIDEBAR = { rail: 72, min: 200, max: 320, standard: 240, snap: 140 } as const;
export type SidebarSize = { collapsed: boolean; width: number };
export const DEFAULT_SIDEBAR_SIZE: SidebarSize = { collapsed: false, width: SIDEBAR.standard };

const clampWidth = (n: number) => Math.round(Math.min(SIDEBAR.max, Math.max(SIDEBAR.min, n)));

// A saved value, cleaned; anything odd is the default.
export function toSidebarSize(raw: unknown): SidebarSize {
  if (!raw || typeof raw !== "object") return DEFAULT_SIDEBAR_SIZE;
  const { collapsed, width } = raw as Record<string, unknown>;
  return { collapsed: collapsed === true, width: typeof width === "number" && Number.isFinite(width) ? clampWidth(width) : SIDEBAR.standard };
}

// Where the edge was let go (the panel's width in px): the rail below the snap point, else a width in range. Folding
// keeps the last open width, so unfolding returns to it.
export function afterDrag(px: number, current: SidebarSize): SidebarSize {
  return px < SIDEBAR.snap ? { collapsed: true, width: current.width } : { collapsed: false, width: clampWidth(px) };
}
