import type { ReactNode } from "react";

export function FilterPills<T extends string>({ options, value, onChange }: { options: { value: T; label: string; icon?: ReactNode }[]; value: T; onChange: (value: T) => void }) {
  return <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">{options.map((option) => <button type="button" key={option.value} onClick={() => onChange(option.value)} className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${value === option.value ? "bg-accent text-on-accent shadow-md shadow-accent/20" : "bg-glass/65 text-gray-500 hover:bg-white"}`}>{option.icon}{option.label}</button>)}</div>;
}
