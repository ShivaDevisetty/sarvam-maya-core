"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { expensesApi, type CurrencySummary } from "@/lib/expensesClient";
import type { CategoryDto } from "@/lib/expensesTypes";
import { ExpenseIcon, ICON_KEYS, PALETTE } from "@/lib/expenseIcons";
import { Chip } from "./Chip";

const inputClass = "w-full rounded-lg border border-surface-muted bg-transparent px-2.5 py-1.5 text-sm outline-none focus:border-accent";

export function CategoriesTab({ categories, summary, onChanged }: { categories: CategoryDto[]; summary: CurrencySummary; onChanged: () => void }) {
  const [addingGroup, setAddingGroup] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const groups = useMemo(() => {
    const byGroup = new Map<string, CategoryDto[]>();
    for (const c of categories.filter((c) => !c.isIncome)) { const list = byGroup.get(c.group) ?? []; list.push(c); byGroup.set(c.group, list); }
    return [...byGroup.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [categories]);
  const income = categories.filter((c) => c.isIncome);
  const overBudget = new Map(summary.budgets.filter((b) => b.status === "over").map((b) => [b.categoryId, b.spent - b.limit]));

  return (
    <div className="flex flex-col gap-5">
      {groups.map(([group, rows]) => (
        <GroupCard key={group} group={group} rows={rows} overBudget={overBudget} adding={addingGroup === group} onAdd={() => setAddingGroup(group)} onCancelAdd={() => setAddingGroup(null)} editingId={editingId} onEdit={setEditingId} onChanged={onChanged} />
      ))}

      <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
        <h2 className="mb-3 text-sm font-semibold">New group</h2>
        <form onSubmit={async (e) => { e.preventDefault(); if (!newGroupName.trim()) return; await expensesApi.createCategory({ name: `${newGroupName.trim()} misc`, group: newGroupName.trim(), isIncome: false }); setNewGroupName(""); onChanged(); }} className="flex gap-2">
          <input value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} placeholder="Group name, e.g. Pets" className={inputClass} />
          <button type="submit" className="flex shrink-0 items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"><Plus size={13} /> Create</button>
        </form>
        <p className="mt-2 text-xs text-gray-500">A group is created by adding its first category. Rename that category afterwards if you like.</p>
      </div>

      <GroupCard group="Income" rows={income} overBudget={new Map()} adding={addingGroup === "Income"} onAdd={() => setAddingGroup("Income")} onCancelAdd={() => setAddingGroup(null)} editingId={editingId} onEdit={setEditingId} onChanged={onChanged} isIncome />

      <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
        <h2 className="mb-3 text-sm font-semibold">Icon library</h2>
        <div className="grid grid-cols-8 gap-2 sm:grid-cols-12">{ICON_KEYS.map((key) => <div key={key} className="flex h-9 flex-col items-center justify-center rounded-lg bg-surface-muted text-gray-500"><ExpenseIcon name={key} size={16} /></div>)}</div>
      </div>
    </div>
  );
}

function GroupCard({ group, rows, overBudget, adding, onAdd, onCancelAdd, editingId, onEdit, onChanged, isIncome }: {
  group: string; rows: CategoryDto[]; overBudget: Map<string, number>; adding: boolean; onAdd: () => void; onCancelAdd: () => void;
  editingId: string | null; onEdit: (id: string | null) => void; onChanged: () => void; isIncome?: boolean;
}) {
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");

  async function addCategory(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!newName.trim()) return;
    const { error: err } = await expensesApi.createCategory({ name: newName.trim(), group, isIncome: Boolean(isIncome) });
    if (err) { setError(err); return; }
    setNewName(""); onCancelAdd(); onChanged();
  }

  async function remove(cat: CategoryDto) {
    if (!window.confirm(`Delete "${cat.name}"? Its transactions keep their other details but lose this category, and any budget for it is removed.`)) return;
    const { data, error: err } = await expensesApi.deleteCategory(cat.id);
    if (!err && data && data.orphanedTransactions > 0) window.alert(`${data.orphanedTransactions} transaction(s) no longer have a category. Recategorize them from the Transactions tab.`);
    onChanged();
  }

  return (
    <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{group}</h2>
        <button onClick={onAdd} className="flex items-center gap-1 text-xs font-medium text-accent"><Plus size={13} /> Add</button>
      </div>
      {rows.length === 0 && !adding && <p className="text-sm text-gray-500">No categories yet.</p>}
      {rows.map((cat) => editingId === cat.id ? (
        <EditCategoryRow key={cat.id} cat={cat} onCancel={() => onEdit(null)} onSaved={() => { onEdit(null); onChanged(); }} />
      ) : (
        <div key={cat.id} className={`flex items-center gap-3 border-t border-surface-muted py-2.5 first:border-t-0 ${overBudget.has(cat.id) ? "rounded-xl bg-red-50 px-2 text-red-700" : ""}`}>
          <Chip icon={cat.icon} color={cat.color} size={30} />
          <span className="flex-1 truncate text-sm">{cat.name}</span>
          {overBudget.has(cat.id) && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-medium text-red-700">over by {Math.round(overBudget.get(cat.id)!)}</span>}
          <button onClick={() => onEdit(cat.id)} aria-label={`Edit ${cat.name}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-accent"><Pencil size={14} /></button>
          <button onClick={() => remove(cat)} aria-label={`Delete ${cat.name}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-red-600"><Trash2 size={14} /></button>
        </div>
      ))}
      {adding && (
        <form onSubmit={addCategory} className="mt-2 flex gap-2 border-t border-surface-muted pt-2.5">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Category name" className={inputClass} autoFocus />
          <button type="submit" className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Add</button>
          <button type="button" onClick={onCancelAdd} className="shrink-0 rounded-lg px-2 py-1.5 text-xs text-gray-500">Cancel</button>
        </form>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function EditCategoryRow({ cat, onCancel, onSaved }: { cat: CategoryDto; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(cat.name);
  const [color, setColor] = useState(cat.color);
  const [icon, setIcon] = useState(cat.icon);
  return (
    <div className="border-t border-surface-muted py-3 first:border-t-0">
      <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mb-2`} />
      <div className="mb-2 flex flex-wrap gap-1.5">{PALETTE.map((hex) => <button key={hex} type="button" onClick={() => setColor(hex)} aria-label={hex} className={`h-5 w-5 rounded-md border-2 ${color === hex ? "border-gray-500" : "border-transparent"}`} style={{ background: hex }} />)}</div>
      <div className="mb-2 grid max-h-28 grid-cols-8 gap-1 overflow-y-auto rounded-lg border border-surface-muted p-1.5 sm:grid-cols-10">{ICON_KEYS.map((key) => <button key={key} type="button" onClick={() => setIcon(key)} className={`flex h-7 items-center justify-center rounded-md ${icon === key ? "bg-accent text-white" : "text-gray-500 hover:bg-surface-muted"}`}><ExpenseIcon name={key} size={14} /></button>)}</div>
      <div className="flex gap-2"><button onClick={async () => { await expensesApi.updateCategory(cat.id, { name, color, icon }); onSaved(); }} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Save</button><button onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs text-gray-500">Cancel</button></div>
    </div>
  );
}
