"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Chip } from "@/components/expenses/Chip";
import { Check, ChevronDown, Search } from "@/components/icons/lucide";

export interface CategoryItem {
  id: string;
  name: string;
  icon?: string;
  color?: string;
}

export interface CategoryPickerProps {
  value: string;
  onChange: (categoryId: string, category?: CategoryItem) => void;
  categories: CategoryItem[];
  placeholder?: string;
  className?: string;
  required?: boolean;
}

export function CategoryPicker({
  value,
  onChange,
  categories,
  placeholder = "Choose a category",
  className = "",
}: CategoryPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchId = useId();

  const selected = useMemo(() => categories.find((c) => c.id === value), [categories, value]);

  useEffect(() => {
    if (!open) return;
    const handleDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery("");
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, query]);

  const select = (cat: CategoryItem) => {
    onChange(cat.id, cat);
    setOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3 py-2 text-start text-sm text-fg shadow-sm transition hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-accent"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {selected ? (
            <>
              <Chip icon={selected.icon || "cart"} color={selected.color || "#888888"} size={26} />
              <span className="truncate font-medium">{selected.name}</span>
            </>
          ) : (
            <span className="text-muted">{placeholder}</span>
          )}
        </div>
        <ChevronDown size={14} className="text-muted shrink-0" />
      </button>

      {open && (
        <div
          role="listbox"
          className="liquid-glass absolute start-0 end-0 z-50 mt-1.5 max-h-80 overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-xl animate-in fade-in zoom-in-95 duration-100"
        >
          {/* Search */}
          <div className="relative mb-2 px-1">
            <Search size={14} className="absolute start-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id={searchId}
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search category..."
              className="w-full rounded-xl border border-line bg-surface-muted py-1.5 ps-8 pe-3 text-xs text-fg outline-none placeholder:text-muted focus:ring-1 focus:ring-accent"
            />
          </div>

          {/* List */}
          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {filtered.map((cat) => {
              const isSelected = cat.id === value;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => select(cat)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-start text-xs transition ${
                    isSelected ? "bg-container text-on-container font-semibold" : "text-fg hover:bg-surface-muted"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Chip icon={cat.icon || "cart"} color={cat.color || "#888888"} size={24} />
                    <span className="truncate font-medium">{cat.name}</span>
                  </div>
                  {isSelected && <Check size={14} className="text-accent shrink-0" />}
                </button>
              );
            })}

            {filtered.length === 0 && (
              <div className="py-6 text-center text-xs text-muted">No categories match &quot;{query}&quot;</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
