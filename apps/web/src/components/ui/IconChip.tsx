import { AppIcon } from "@/components/icons/AppIcon";
import { hasModuleIcon, ModuleIcon } from "@/components/icons/ModuleIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import type { CardTint } from "./Card";

const tintClasses: Record<CardTint, string> = {
  white: "bg-surface-muted text-accent",
  yellow: "bg-yellow-200/70 text-yellow-700",
  mint: "bg-emerald-200/70 text-emerald-700",
  pink: "bg-pink-200/70 text-pink-700",
  lilac: "bg-accent-soft text-accent",
  peach: "bg-orange-200/70 text-orange-700",
};

// Page-header icon. Module icons are the illustrated, animated tiles (ModuleIcon); anything else is a tinted chip.
export function IconChip({ icon, tint = "white", size = 18 }: { icon: IconName; tint?: CardTint; size?: number }) {
  if (hasModuleIcon(icon)) return <ModuleIcon name={icon} size={40} />;
  return <span className={`flex h-10 w-10 items-center justify-center rounded-chip shadow-sm sheen ${tintClasses[tint]}`}><AppIcon name={icon} size={size} /></span>;
}
