"use client";

import { useEffect, useState } from "react";
import { loadImportSettings } from "@/lib/expensesClient";
import type { CategoryDto } from "@/lib/expensesTypes";
import { setAccountRules } from "@/lib/categoryRules";
import { readImport, signature, type ImportPreferences } from "@/lib/importPreferences";

// What statement imports have remembered (lib/importPreferences.ts), so each can be looked at and forgotten: merchants
// with a category, and the bank files that are read without choosing columns again. Nothing here until there is one.
export function ImportMemory({ categories }: { categories: CategoryDto[] }) {
  const [saved, setSaved] = useState<ImportPreferences | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { void loadImportSettings().then(setSaved); }, []);

  async function forget(query: string) {
    setError("");
    const res = await fetch(`/api/finance/import-settings?${query}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) return setError("Couldn't forget that. Check your connection and try again.");
    const left = readImport({ cashflowImport: await res.json().catch(() => null) });
    setAccountRules(left.rules);
    setSaved(left);
  }

  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name;
  const rules = saved?.rules.filter((rule) => nameOf(rule.categoryId)) ?? [];
  if (!saved || (!rules.length && !saved.templates.length)) return null;
  const row = "flex min-h-11 items-center gap-3 border-b border-line py-1.5 text-sm last:border-b-0";
  const button = "min-h-11 shrink-0 rounded-full px-3 text-xs font-semibold text-muted hover:bg-surface-muted hover:text-fg";
  return (
    <section aria-label="Remembered from imports" className="rounded-card bg-surface p-5 shadow-md">
      <h2 className="text-base font-semibold">Remembered from imports</h2>
      <p className="mt-1 text-sm text-muted">Used by statement imports, Quick add and receipt scanning on every device you sign in on.</p>
      {rules.length > 0 && (
        <ul aria-label="Merchant rules" className="mt-3">
          {rules.map((rule) => (
            <li key={rule.merchant} className={row}>
              <span className="min-w-0 flex-1 truncate capitalize" title={rule.merchant}>{rule.merchant}</span>
              <span className="max-w-[45%] truncate text-muted">{nameOf(rule.categoryId)}</span>
              <button type="button" aria-label={`Forget ${rule.merchant}`} onClick={() => forget(`merchant=${encodeURIComponent(rule.merchant)}`)} className={button}>Forget</button>
            </li>
          ))}
        </ul>
      )}
      {saved.templates.length > 0 && (
        <ul aria-label="Statement templates" className="mt-3">
          {saved.templates.map((template) => (
            <li key={signature(template.headers)} className={row}>
              <span className="min-w-0 flex-1 truncate" title={template.headers.join(", ")}>Statement with {template.headers.slice(0, 3).join(", ")}{template.headers.length > 3 ? "…" : ""}</span>
              <button type="button" aria-label={`Forget the statement with ${template.headers.slice(0, 3).join(", ")}`} onClick={() => forget(`template=${encodeURIComponent(signature(template.headers))}`)} className={button}>Forget</button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-expense">{error}</p>}
    </section>
  );
}
