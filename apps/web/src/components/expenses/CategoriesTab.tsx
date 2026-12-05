"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Plus } from "@/components/icons/lucide";
import { expensesApi, type CurrencySummary } from "@/lib/expensesClient";
import type { CategoryDto } from "@/lib/expensesTypes";
import { Chip } from "./Chip";
import { CategoryEditor } from "./CategoryEditor";
import { ImportMemory } from "./ImportMemory";

const inputClass = "w-full rounded-[15px] bg-surface-muted px-4 py-3 text-sm text-fg outline-none focus:ring-2 focus:ring-accent";

// Which editor is open: a category being edited, or a new one for a group.
type Editing = { category: CategoryDto } | { group: string; isIncome: boolean } | null;

// Sarvix's category list: a tile and name per category, grouped; tapping one opens Sarvix's editor (CategoryEditor).
export function CategoriesTab({ categories, summary, onChanged }: { categories: CategoryDto[]; summary: CurrencySummary; onChanged: () => void }) {
  const [newGroupName, setNewGroupName] = useState("");
  const [editing, setEditing] = useState<Editing>(null);

  const groups = useMemo(() => {
    const byGroup = new Map<string, CategoryDto[]>();
    for (const c of categories.filter((c) => !c.isIncome)) { const list = byGroup.get(c.group) ?? []; list.push(c); byGroup.set(c.group, list); }
    return [...byGroup.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [categories]);
  const income = categories.filter((c) => c.isIncome);
  // A category in an over-limit monthly budget shows that budget's overspend (a budget may cover several categories).
  const overBudget = new Map(summary.budgets.filter((b) => b.status === "over").flatMap((b) => b.categoryIds.map((id) => [id, b.spent - b.limit] as const)));

  async function remove(cat: CategoryDto) {
    if (!window.confirm(`Delete "${cat.name}"? Its transactions keep their other details but lose this category; a budget with only this category is removed, and one with others just loses it.`)) return;
    const { data, error: err } = await expensesApi.deleteCategory(cat.id);
    if (!err && data && data.orphanedTransactions > 0) window.alert(`${data.orphanedTransactions} transaction(s) no longer have a category. Recategorize them from the Transactions tab.`);
    setEditing(null);
    onChanged();
  }

  const card = (group: string, rows: CategoryDto[], isIncome: boolean) => (
    <GroupCard key={group} group={group} rows={rows} overBudget={isIncome ? new Map() : overBudget} onAdd={() => setEditing({ group, isIncome })} onOpen={(category) => setEditing({ category })} />
  );

  return (
    <div className="flex flex-col gap-5">
      {groups.map(([group, rows]) => card(group, rows, false))}

      <div className="rounded-card bg-surface p-5 shadow-md">
        <h2 className="mb-3 text-base font-semibold">New group</h2>
        <form onSubmit={async (e) => { e.preventDefault(); if (!newGroupName.trim()) return; await expensesApi.createCategory({ name: `${newGroupName.trim()} misc`, group: newGroupName.trim(), isIncome: false }); setNewGroupName(""); onChanged(); }} className="flex gap-2">
          <input value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} placeholder="Group name, e.g. Pets" aria-label="New group name" className={inputClass} />
          <button type="submit" className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-5 py-3 text-sm font-semibold"><Plus size={18} /> Create</button>
        </form>
        <p className="mt-2 text-sm text-muted">A group is created by adding its first category. Rename that category afterwards if you like.</p>
      </div>

      {card("Income", income, true)}

      <ImportMemory categories={categories} />

      {editing && (
        <CategoryEditor
          {...("category" in editing ? { category: editing.category, group: editing.category.group } : { group: editing.group, isIncome: editing.isIncome })}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); onChanged(); }}
          onDelete={"category" in editing ? () => remove(editing.category) : undefined}
        />
      )}
    </div>
  );
}

function GroupCard({ group, rows, overBudget, onAdd, onOpen }: {
  group: string; rows: CategoryDto[]; overBudget: Map<string, number>; onAdd: () => void; onOpen: (category: CategoryDto) => void;
}) {
  return (
    <div className="rounded-card bg-surface p-5 shadow-md">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-semibold">{group}</h2>
        <button type="button" onClick={onAdd} className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold"><Plus size={18} /> Add</button>
      </div>
      {rows.length === 0 && <p className="text-sm text-muted">No categories yet.</p>}
      {rows.map((cat) => (
        <button key={cat.id} type="button" onClick={() => onOpen(cat)} aria-label={`Edit ${cat.name}`}
          className={`flex w-full items-center gap-4 rounded-2xl px-2 py-2.5 text-start hover:bg-surface-muted ${overBudget.has(cat.id) ? "bg-danger/10" : ""}`}>
          <Chip icon={cat.icon} color={cat.color} size={44} />
          <span className="flex-1 truncate text-base">{cat.name}</span>
          {overBudget.has(cat.id) && <span className="rounded-full bg-danger/15 px-2.5 py-0.5 text-xs font-semibold text-danger">over by {Math.round(overBudget.get(cat.id)!)}</span>}
          <ChevronRight size={20} className="shrink-0 text-muted" />
        </button>
      ))}
    </div>
  );
}
