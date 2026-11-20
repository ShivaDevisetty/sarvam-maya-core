import { AppIcon } from "@/components/icons/AppIcon";
import { hasModuleIcon, ModuleIcon } from "@/components/icons/ModuleIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import type { CardTint } from "./Card";

// The app's pastel tints (globals.css --tint-*), which soften in dark mode, as Cashflow's cards use.
const tintClasses: Record<CardTint, string> = {
  white: "bg-surface-muted text-accent",
  yellow: "bg-tint-yellow text-fg",
  mint: "bg-tint-mint text-fg",
  pink: "bg-tint-pink text-fg",
  lilac: "bg-accent-soft text-accent",
  peach: "bg-tint-peach text-fg",
};

// Page-header icon. Module icons are the illustrated, animated tiles (ModuleIcon); anything else is a tinted chip.
export function IconChip({ icon, tint = "white", size = 18 }: { icon: IconName; tint?: CardTint; size?: number }) {
  if (hasModuleIcon(icon)) return <ModuleIcon name={icon} size={40} />;
  return <span className={`flex h-10 w-10 items-center justify-center rounded-chip shadow-sm ${tintClasses[tint]}`}><AppIcon name={icon} size={size} /></span>;
}
