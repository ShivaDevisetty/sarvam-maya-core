import type { ReactNode } from "react";

export function FilterPills<T extends string>({ options, value, onChange }: { options: { value: T; label: string; icon?: ReactNode }[]; value: T; onChange: (value: T) => void }) {
  // Soft UI: every pill is raised; the selected one is the accent pill. The padding keeps the shadows from being clipped by the scroll box.
  return <div className="-m-3 flex gap-3 overflow-x-auto p-3 [scrollbar-width:thin]">{options.map((option) => <button type="button" key={option.value} onClick={() => onChange(option.value)} className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${value === option.value ? "bg-accent text-on-accent" : "bg-surface text-gray-500 shadow-sm hover:text-fg"}`}>{option.icon}{option.label}</button>)}</div>;
}
