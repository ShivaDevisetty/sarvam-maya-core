import type { ReactNode } from "react";
import { Card, type CardTint } from "./Card";

export function StatTile({ label, value, sublabel, trend, tint = "white", icon }: { label: string; value: string | number; sublabel?: string; trend?: string; tint?: CardTint; icon?: ReactNode }) {
  return <Card tint={tint} padding="compact" className="min-h-32"><div className="flex items-start justify-between gap-3"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>{icon}</div><p className="mt-4 text-3xl font-bold tracking-tight">{value}</p>{(trend || sublabel) && <p className="mt-1 text-xs text-gray-500">{trend && <span className="mr-1 font-semibold text-emerald-600">{trend}</span>}{sublabel}</p>}</Card>;
}
