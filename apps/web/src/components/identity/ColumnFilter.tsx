"use client";

import { useEffect, useRef, useState } from "react";
import { Filter } from "@/components/icons/lucide";
import s from "./identity.module.css";

// A funnel button in a table header that opens a small filter panel (Azure portal column filter). The panel is fixed
// to the viewport, so the table's horizontal scroll box does not clip it; scrolling or resizing closes it.
export function ColumnFilter({ label, active, onClear, children }: { label: string; active: boolean; onClear: () => void; children: React.ReactNode }) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onDown = (e: MouseEvent) => { if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); btn.current?.focus(); } };
    const onScroll = (e: Event) => { if (!pop.current?.contains(e.target as Node)) close(); };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    pop.current?.querySelector<HTMLElement>("input, select")?.focus();
    return () => { window.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey); window.removeEventListener("resize", close); window.removeEventListener("scroll", onScroll, true); };
  }, [pos]);

  const toggle = () => {
    if (pos) return setPos(null);
    const r = btn.current!.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 268)), top: r.bottom + 4 });
  };

  return (
    <>
      <button ref={btn} type="button" className={`${s.colBtn} ${active ? s.colOn : ""}`} aria-label={`Filter ${label}${active ? " (on)" : ""}`} aria-expanded={!!pos} title={`Filter ${label}`} onClick={toggle}>
        <Filter size={13} fill={active ? "currentColor" : "none"} />
      </button>
      {pos && (
        <div ref={pop} role="dialog" aria-label={`Filter ${label}`} className={`${s.colPop} liquid-glass`} style={pos}>
          <p className="mb-2 text-[13px] font-semibold">Filter by {label.toLowerCase()}</p>
          <div className="flex flex-col gap-2 text-[13px] font-normal">{children}</div>
          <div className="mt-3 flex items-center justify-between">
            <button type="button" className={s.link} disabled={!active} onClick={onClear}>Clear</button>
            <button type="button" className={`${s.btn} !h-7`} onClick={() => setPos(null)}>Done</button>
          </div>
        </div>
      )}
    </>
  );
}

// Radio options inside a ColumnFilter panel; "" is the "Any" choice.
export function Radios<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <>{options.map(([v, label]) => <label key={v}><input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} />{label}</label>)}</>;
}

// Multi-select checkboxes with a count beside each option.
export function Checks<T extends string>({ values, options, counts, onChange }: { values: T[]; options: [T, string][]; counts?: Record<string, number>; onChange: (v: T[]) => void }) {
  return <>{options.map(([v, label]) => (
    <label key={v}><input type="checkbox" checked={values.includes(v)} onChange={(e) => onChange(e.target.checked ? [...values, v] : values.filter((x) => x !== v))} />
      {label}{counts && <span className={`ml-auto ${s.muted}`}>{counts[v] ?? 0}</span>}</label>
  ))}</>;
}
