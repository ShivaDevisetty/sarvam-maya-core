import type { ElementType } from "react";
import type { CardTint } from "./Card";

const tintClasses: Record<CardTint, string> = {
  white: "bg-surface-muted text-accent",
  yellow: "bg-yellow-200/70 text-yellow-700",
  mint: "bg-emerald-200/70 text-emerald-700",
  pink: "bg-pink-200/70 text-pink-700",
  lilac: "bg-violet-200/70 text-violet-700",
  peach: "bg-orange-200/70 text-orange-700",
};

export function IconChip({ icon: Icon, tint = "white", size = 18 }: { icon: ElementType; tint?: CardTint; size?: number }) {
  return <span className={`flex h-10 w-10 items-center justify-center rounded-chip ${tintClasses[tint]}`}><Icon size={size} /></span>;
}
