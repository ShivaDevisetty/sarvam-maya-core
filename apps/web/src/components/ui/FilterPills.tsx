import type { ReactNode } from "react";

export function FilterPills<T extends string>({ options, value, onChange }: { options: { value: T; label: string; icon?: ReactNode }[]; value: T; onChange: (value: T) => void }) {
  // Cashew's selection chips: the chosen one in the secondaryContainer colour, the rest on the light track colour.
  // The padding keeps focus rings from being clipped by the scroll box.
  return <div className="-m-1 flex gap-2 overflow-x-auto p-1 [scrollbar-width:thin]">{options.map((option) => <button type="button" key={option.value} onClick={() => onChange(option.value)} aria-pressed={value === option.value} className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${value === option.value ? "bg-container text-on-container" : "bg-surface-muted text-fg hover:bg-container/60"}`}>{option.icon}{option.label}</button>)}</div>;
}
