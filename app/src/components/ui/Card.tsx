import type { HTMLAttributes, ReactNode } from "react";

export type CardTint = "white" | "yellow" | "mint" | "pink" | "lilac" | "peach";

const tintClasses: Record<CardTint, string> = {
  white: "bg-surface",
  yellow: "bg-tint-yellow",
  mint: "bg-tint-mint",
  pink: "bg-tint-pink",
  lilac: "bg-tint-lilac",
  peach: "bg-tint-peach",
};

export function Card({ tint = "white", padding = "generous", children, className = "", ...props }: HTMLAttributes<HTMLDivElement> & { tint?: CardTint; padding?: "compact" | "generous"; children: ReactNode }) {
  return <div className={`rounded-card shadow-[0_16px_40px_rgba(86,76,150,0.10)] ${tintClasses[tint]} ${padding === "generous" ? "p-6" : "p-4"} ${className}`} {...props}>{children}</div>;
}
