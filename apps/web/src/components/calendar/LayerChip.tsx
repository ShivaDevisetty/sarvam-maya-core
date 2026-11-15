"use client";

import Link from "next/link";
import { Cake, Heart, Plane, Receipt, RefreshCw, ShieldCheck, X } from "@/components/icons/lucide";
import { tint } from "@/lib/calendar";
import { iconColor, SOURCE_COLOR, SOURCE_LABEL, type LayerItem } from "@/lib/calendarLayers";
import { formatMoney } from "@/lib/bankingSections";
import { dateLocale } from "@/lib/displayState";

// Things from other modules in Calendar (bills, renewals, birthdays, trips, ID expiry): outlined like tasks, with the
// source's icon and colour, so they never look like events.
const ICON = { bills: Receipt, renewals: RefreshCw, birthdays: Cake, trips: Plane, ids: ShieldCheck } as const;
export const iconOf = (item: LayerItem) => (item.kind === "anniversary" ? Heart : ICON[item.source]);
const OPEN_IN: Record<LayerItem["source"], string> = { bills: "Home", renewals: "Home", birthdays: "Contacts", trips: "Travel", ids: "My IDs" };
const label = (item: LayerItem) => SOURCE_LABEL[item.source];
const longDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function LayerChip({ item, onClick }: { item: LayerItem; onClick: (item: LayerItem) => void }) {
  const color = SOURCE_COLOR[item.source];
  const Icon = iconOf(item);
  return (
    <button type="button" onClick={(click) => { click.stopPropagation(); onClick(item); }} title={`${item.title} (${label(item)})`}
      style={{ background: tint(color, 12), boxShadow: `inset 0 0 0 1px ${tint(color, 45)}` }}
      className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[11px] text-fg">
      <Icon size={11} className="shrink-0" style={{ color: iconColor(item.source) }} aria-hidden />
      <span className="sr-only">{label(item)}:</span>
      <span className="min-w-0 truncate font-medium">{item.title}</span>
    </button>
  );
}

// Opened from Calendar (inside the page's Modal): what it is, when, and a link to it in its own module.
export function LayerDetail({ item, onClose }: { item: LayerItem; onClose: () => void }) {
  const Icon = iconOf(item);
  const when = item.endDay && item.endDay !== item.day ? `${longDay(item.day)} – ${longDay(item.endDay)}` : longDay(item.day);
  return (
    <div className="relative rounded-card liquid-glass p-6">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute right-4 top-4 rounded-full bg-surface-muted p-2 text-muted"><X size={16} /></button>
      <p className="flex items-center gap-1.5 pr-10 text-xs font-semibold uppercase tracking-widest text-muted"><Icon size={14} style={{ color: iconColor(item.source) }} aria-hidden />{label(item)}</p>
      <h2 className="mt-3 break-words pr-8 text-2xl font-bold">{item.title}</h2>
      <p className="mt-1 text-sm text-muted">{when}</p>
      {(item.amount !== undefined || item.note) && (
        <p className="mt-1 text-sm text-muted">{[item.amount !== undefined ? formatMoney(item.amount, item.currency) : null, item.note].filter(Boolean).join(" · ")}</p>
      )}
      <div className="mt-5"><Link href={item.href} className="inline-flex h-11 items-center rounded-full bg-accent px-5 text-sm font-bold text-on-accent">Open in {OPEN_IN[item.source]}</Link></div>
    </div>
  );
}
