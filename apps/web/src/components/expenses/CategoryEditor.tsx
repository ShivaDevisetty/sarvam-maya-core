"use client";

import { useEffect, useId, useRef, useState } from "react";
import { expensesApi } from "@/lib/expensesClient";
import type { CategoryDto } from "@/lib/expensesTypes";
import { suggestCategoryIcon } from "@/lib/categoryIcons";
import { CATEGORY_COLORS, onAccentFor } from "@/theme/palettes";
import { CloseButton } from "@/components/ui/CloseButton";
import { IconPicker } from "@/components/ui/IconPicker";
import { Chip } from "./Chip";

// Sarvix's add/edit category page as a sheet: the icon next to a big name field (tap the icon to pick a picture or an
// emoji), Sarvix's colours, Expense or Income, and a full-width save button. A new category's picture follows its name
// (suggestCategoryIcon) until one is picked by hand.
export function CategoryEditor({ category, group, isIncome = false, onClose, onSaved, onDelete }: {
  category?: CategoryDto; group: string; isIncome?: boolean; onClose: () => void; onSaved: () => void; onDelete?: () => void;
}) {
  const titleId = useId();
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "");
  const [iconPicked, setIconPicked] = useState(Boolean(category));
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLORS[0]);
  const [income, setIncome] = useState(category?.isIncome ?? isIncome);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => { nameRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") (picking ? setPicking(false) : onClose()); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [picking, onClose]);

  const shownIcon = iconPicked ? icon : suggestCategoryIcon(name) ?? (icon || "more-horizontal");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setError("Give the category a name"); return; }
    setSaving(true); setError("");
    const iconChanged = !category || shownIcon !== category.icon;
    const { error: err } = category
      ? await expensesApi.updateCategory(category.id, { name: name.trim(), color, ...(iconChanged ? { icon: shownIcon } : {}) })
      : await expensesApi.createCategory({ name: name.trim(), group: income ? "Income" : group, isIncome: income, icon: shownIcon, color });
    setSaving(false);
    if (err) { setError(err); return; }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby={titleId} className="liquid-glass flex max-h-[92dvh] w-[min(560px,100%)] flex-col gap-5 overflow-y-auto rounded-[28px] p-6">
        <div className="flex items-center gap-3">
          <h2 id={titleId} className="text-2xl font-bold">{category ? "Edit category" : "Add category"}</h2>
          <CloseButton onClose={onClose} />
        </div>

        <div className="flex items-center gap-4">
          <button type="button" onClick={() => setPicking(true)} aria-label="Choose icon" title="Choose icon" className="rounded-[22px] transition active:scale-95">
            <Chip icon={shownIcon} color={color} size={72} />
          </button>
          <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Category name" maxLength={60}
            className="min-w-0 flex-1 rounded-[15px] bg-surface-muted px-5 py-4 text-xl font-semibold text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent" />
        </div>

        <div>
          <p id={`${titleId}-colour`} className="mb-2 text-sm font-semibold text-muted">Colour</p>
          <div role="radiogroup" aria-labelledby={`${titleId}-colour`} className="flex flex-wrap items-center gap-2.5">
            {CATEGORY_COLORS.map((hex) => (
              <button key={hex} type="button" role="radio" aria-checked={color === hex} aria-label={hex} title={hex} onClick={() => setColor(hex)}
                className={`grid h-10 w-10 place-items-center rounded-full transition ${color === hex ? "ring-[3px] ring-fg ring-offset-2 ring-offset-[var(--bg)]" : "hover:scale-105"}`}
                style={{ background: hex, color: onAccentFor(hex) }}>
                {color === hex && "✓"}
              </button>
            ))}
            <label className="flex items-center gap-2 rounded-full bg-surface-muted py-1 ps-1 pe-3 text-sm">
              <input type="color" aria-label="Custom colour" value={color.toLowerCase()} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-8 w-8 cursor-pointer rounded-full border-0 bg-transparent p-0" />
              Custom
            </label>
          </div>
        </div>

        {!category && (
          <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-2 rounded-full bg-surface-muted p-1">
            {[false, true].map((value) => (
              <button key={String(value)} type="button" role="radio" aria-checked={income === value} onClick={() => setIncome(value)}
                className={`rounded-full py-2.5 text-sm font-semibold ${income === value ? "bg-container text-on-container" : "text-muted"}`}>
                {value ? "Income" : "Expense"}
              </button>
            ))}
          </div>
        )}

        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}

        <div className="flex flex-col gap-2">
          <button type="submit" disabled={saving} className="w-full rounded-[20px] bg-accent py-4 text-base font-semibold disabled:opacity-60">
            {saving ? "Saving..." : category ? "Save changes" : "Add category"}
          </button>
          {category && onDelete && <button type="button" onClick={onDelete} className="w-full rounded-[20px] py-3 text-sm font-semibold text-danger hover:bg-danger/10">Delete category</button>}
        </div>
      </form>
      {/* Outside the form, so Enter in the picker's fields doesn't save the category. */}
      {picking && <IconPicker value={shownIcon} onPick={(value) => { setIcon(value); setIconPicked(true); setPicking(false); }} onClose={() => setPicking(false)} />}
    </div>
  );
}
