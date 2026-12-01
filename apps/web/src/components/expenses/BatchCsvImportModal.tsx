"use client";

import { useEffect, useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { accountRuleFor, learnMerchantCategories, matchCategoryRule, merchantKey, setAccountRules } from "@/lib/categoryRules";
import { readImport, ruleKey, templateFor, type ImportTemplate } from "@/lib/importPreferences";
import { formatAmount } from "@/lib/display";
import { currentDisplay } from "@/lib/displayState";
import { expensesApi, loadImportSettings } from "@/lib/expensesClient";
import { CURRENCY_SYMBOL, MAX_IMPORT_ROWS, type AccountDto, type CategoryDto } from "@/lib/expensesTypes";
import {
  buildRows, categoriesFor, detectColumns, detectDateOrder, firstAllowed, guessMoneyOut, isCardRepayment, isDuplicate, parseCsv, statementGaps, suggestMatches,
  type AroundTx, type ColumnMap, type DateOrder, type MoneyOut,
} from "@/lib/statementCsv";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { cleanMerchantName } from "@/lib/brandLogos";
import { regionFor } from "@/lib/regionalPresets";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const fieldClass = "w-full rounded-xl border border-line bg-surface px-2.5 py-2 text-sm text-fg outline-none focus:border-accent";
const latestDate = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString().slice(0, 10);
};

type Existing = { date: string; amount: number; description: string };

function Select({ label, value, onChange, options, children }: { label: string; value: string; onChange: (value: string) => void; options?: string[]; children?: React.ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-muted">
      <span className="mb-1 block">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass}>
        {children}
        {options?.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

// Everything is read in the browser. Only the rows you tick are sent, together, to /api/expenses/batch.
// A category comes from your pick on the row, the rule you saved for that merchant, the file's own column, what you've
// used for that merchant before, then the built-in rules. A file with the same header row as one imported before is
// read the same way (lib/importPreferences.ts).
// `onUnsure`: the answer to an import was lost, so the page behind may be out of date (nothing is said to have worked).
export function BatchCsvImportModal({ onClose, onImported, onUnsure, initialFile }: { onClose: () => void; onImported: () => void; onUnsure?: () => void; initialFile?: File }) {
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [accountId, setAccountId] = useState("");
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [headers, setHeaders] = useState<string[]>([]);
  const [cells, setCells] = useState<string[][]>([]);
  const [map, setMap] = useState<ColumnMap>({ date: "", description: "", amount: "", credit: "", category: "" });
  const [dateOrder, setDateOrder] = useState<DateOrder | "">("");
  const [moneyOut, setMoneyOut] = useState<MoneyOut>("negative");
  const [fallbackOut, setFallbackOut] = useState("");
  const [fallbackIn, setFallbackIn] = useState("");
  const [existing, setExisting] = useState<Existing[]>([]);
  const [around, setAround] = useState<AroundTx[]>([]); // for refund and transfer suggestions
  const [usedBefore, setUsedBefore] = useState<Map<string, string>>(new Map());
  const [changed, setChanged] = useState<Set<number>>(new Set()); // rows ticked or unticked by hand
  const [picked, setPicked] = useState<Map<number, string>>(new Map()); // categories chosen by hand, by row
  const [templates, setTemplates] = useState<ImportTemplate[]>([]);
  const [remembered, setRemembered] = useState(false); // this file was read with a saved template
  const [byHand, setByHand] = useState<Set<number>>(new Set()); // rows whose category was picked one by one
  const [unsure, setUnsure] = useState(false); // an answer was lost: the same rows can be sent again, and nothing else
  const [importKey, setImportKey] = useState(""); // this reading of the file (POST /api/expenses/batch)
  const [keepPicks, setKeepPicks] = useState(true);
  const [onlyCheck, setOnlyCheck] = useState(false);
  const [bulk, setBulk] = useState("");
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    Promise.all([expensesApi.accounts(), expensesApi.categories(), loadImportSettings()]).then(([acc, cat, saved]) => {
      setTemplates(saved.templates);
      if (acc.data) { setAccounts(acc.data); setAccountId(acc.data[0]?.id ?? ""); }
      if (cat.data) {
        setCategories(cat.data);
        setFallbackOut(cat.data.find((c) => !c.isIncome)?.id ?? "");
        setFallbackIn(cat.data.find((c) => c.isIncome)?.id ?? "");
      }
    });
    fetch("/api/expenses/batch?history=1")
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => [])
      .then((history) => setUsedBefore(learnMerchantCategories(history)));
  }, []); // once: the page behind re-renders while this is open, and must not put the first account back
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // The template may arrive after the file was read (a file dropped before the settings loaded).
  useEffect(() => {
    if (headers.length) applyTemplate(headers, templates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templates]);

  function applyTemplate(head: string[], saved: ImportTemplate[]) {
    const template = templateFor(saved, head);
    setRemembered(!!template);
    if (!template) return;
    // The saved names may differ in case from this file's: matched by place.
    const here = (name: string) => (name ? head[template.headers.indexOf(name)] ?? "" : "");
    setMap((prev) => ({ ...prev, date: here(template.map.date), description: here(template.map.description), amount: here(template.map.amount), credit: here(template.map.credit), category: here(template.map.category) }));
    setDateOrder(template.dateOrder);
    setMoneyOut(template.moneyOut);
    setAccountId(template.accountId);
  }

  useEffect(() => {
    if (initialFile) readFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const account = accounts.find((a) => a.id === accountId);
  // Unclear dates follow the account's country: day first for rupees, month first for dollars.
  const order: DateOrder = dateOrder || regionFor(account?.currency).dateOrder || "MDY"; // the region's usual order when the dates don't say
  const spending = useMemo(() => categoriesFor(categories, "EXPENSE"), [categories]);
  const income = useMemo(() => categoriesFor(categories, "INCOME"), [categories]);

  const rows = useMemo(() => {
    if (!map.date || !map.description || !map.amount) return [];
    return buildRows(headers, cells, map, { dateOrder: order, moneyOut, latestDate: latestDate() }).map((row) => {
      const allowed = row.type === "INCOME" ? income : spending;
      const named = allowed.find((c) => c.name.toLowerCase() === row.category.toLowerCase());
      const rule = matchCategoryRule(row.description, allowed);
      const fallback = row.type === "INCOME" ? fallbackIn : fallbackOut;
      const categoryId = firstAllowed(allowed.map((c) => c.id), [picked.get(row.index), accountRuleFor(row.description), named?.id, usedBefore.get(merchantKey(row.description)), rule?.categoryId]) ?? fallback;
      const duplicate = !row.problem && isDuplicate(row, existing);
      return { ...row, categoryId, categoryOptions: allowed, duplicate, repayment: isCardRepayment(account?.kind, row) };
    });
  }, [headers, cells, map, order, moneyOut, spending, income, fallbackIn, fallbackOut, existing, usedBefore, picked, account?.kind, templates]);

  // Which days to compare with what the account already holds.
  const days = useMemo(() => rows.flatMap((row) => (row.date ? [row.date] : [])).sort(), [rows]);
  const first = days[0];
  const last = days[days.length - 1];
  useEffect(() => {
    if (!accountId || !first || !last) return;
    let cancelled = false;
    fetch(`/api/expenses/batch?accountId=${encodeURIComponent(accountId)}&from=${first}&to=${last}`)
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => [])
      .then((list: Existing[]) => { if (!cancelled) setExisting(list); });
    fetch(`/api/expenses/batch?accountId=${encodeURIComponent(accountId)}&from=${first}&to=${last}&around=1`)
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => [])
      .then((list: AroundTx[]) => { if (!cancelled) setAround(list); });
    return () => { cancelled = true; };
  }, [accountId, first, last]);

  const suggestions = useMemo(() => suggestMatches(rows.filter((row) => !row.duplicate), around, accountId), [rows, around, accountId]);

  // A possible payment to the card is only pointed out, like a refund or a transfer (ADR 0026): nothing is unticked by a guess.
  const tickedByDefault = (row: (typeof rows)[number]) => !row.problem && !row.duplicate;
  const isTicked = (row: (typeof rows)[number]) => !row.problem && tickedByDefault(row) !== changed.has(row.index);
  const ticked = rows.filter(isTicked);
  const canSelect = rows.filter((row) => !row.problem);
  const repayments = ticked.filter((row) => row.repayment).length;
  const gaps = useMemo(() => (map.balance ? statementGaps(rows, cells.map((row) => row[headers.indexOf(map.balance!)] ?? "")) : []), [rows, cells, headers, map.balance]);
  const unreadable = rows.filter((row) => row.problem).length;
  const gapAt = new Set(gaps.map((gap) => gap.index));
  const toCheck = (row: (typeof rows)[number]) => !!row.problem || row.duplicate || row.repayment || suggestions.has(row.index) || gapAt.has(row.index);
  const shown = onlyCheck ? rows.filter(toCheck) : rows;
  // One category for every ticked row of its own kind (spending or income); the others keep theirs.
  // Filing many at once is a default, not a choice about each merchant: it's never remembered as a rule.
  const setForTicked = (categoryId: string) => {
    const rowsToSet = ticked.filter((row) => row.categoryOptions.some((c) => c.id === categoryId)).map((row) => row.index);
    setPicked((prev) => new Map([...prev, ...rowsToSet.map((index) => [index, categoryId] as const)]));
    setByHand((prev) => new Set([...prev].filter((index) => !rowsToSet.includes(index))));
  };
  const toggle = (index: number) => setChanged((prev) => {
    const next = new Set(prev);
    if (!next.delete(index)) next.add(index);
    return next;
  });
  // Tick all, or clear all when everything is already ticked.
  const toggleAll = () => {
    const tickAll = ticked.length < canSelect.length;
    setChanged(new Set(canSelect.filter((row) => tickedByDefault(row) !== tickAll).map((row) => row.index)));
  };

  async function readFile(file: File) {
    setError("");
    setDone("");
    if (file.size > MAX_FILE_BYTES) return setError("That file is over 5 MB. Export a shorter date range.");
    const [head, ...body] = parseCsv(await file.text());
    if (!head || !body.length) return setError("That file has no rows to read.");
    if (body.length > MAX_IMPORT_ROWS) return setError(`That file has ${body.length.toLocaleString()} rows. Import at most ${MAX_IMPORT_ROWS.toLocaleString()} at a time.`);
    const detected = detectColumns(head);
    const at = (column: string) => body.map((row) => row[head.indexOf(column)] ?? "");
    setFileName(file.name);
    setHeaders(head);
    setCells(body);
    setMap(detected);
    setChanged(new Set());
    setPicked(new Map());
    setByHand(new Set());
    setImportKey(crypto.randomUUID());
    setUnsure(false);
    setExisting([]);
    setAround([]);
    setDateOrder(detected.date ? detectDateOrder(at(detected.date)) ?? "" : "");
    setMoneyOut(detected.amount ? guessMoneyOut(at(detected.amount)) : "negative");
    setOnlyCheck(false);
    applyTemplate(head, templates);
  }

  async function importRows() {
    setImporting(true);
    setError("");
    const res = await fetch("/api/expenses/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId,
        importKey,
        rows: ticked.map(({ index, type, description, amount, date, categoryId }) => ({ line: index, type, description, amount, date, categoryId })),
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    // A refusal says why. No answer (or a gateway's page) leaves it unknown: sending the same rows again is safe.
    if (!res?.ok && data?.error) { setImporting(false); if (res?.status === 503) { setUnsure(true); onUnsure?.(); } return setError(data.error); }
    if (!res?.ok || !data) { setImporting(false); setUnsure(true); onUnsure?.(); return setError("The answer was lost, so it isn't known whether the rows were added. Press Import again: rows already added aren't added twice. To change anything, close this window and look at your transactions first."); }
    // The button stays off until the rows are gone.
    const kept = await remember();
    setImporting(false);
    setDone(`Added ${data.inserted} transaction${data.inserted === 1 ? "" : "s"}.${data.already ? ` ${data.already} had been added already.` : ""}${kept ? "" : " How this file is read couldn't be saved for next time."}`);
    setHeaders([]);
    setCells([]);
    onImported();
  }

  // After an import: how this bank's file is read and, when asked, the categories picked by hand. The import itself is
  // done, so a failure here only says so.
  async function remember() {
    const rules = keepPicks ? [...new Map(ticked.filter((row) => byHand.has(row.index) && picked.get(row.index) === row.categoryId && ruleKey(row.description)).map((row) => [ruleKey(row.description), { merchant: ruleKey(row.description), categoryId: row.categoryId }])).values()].slice(0, 200) : [];
    const { date, description, amount, credit, category } = map;
    const res = await fetch("/api/finance/import-settings", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rules, template: { headers, map: { date, description, amount, credit, category }, dateOrder: order, moneyOut, accountId } }),
    }).catch(() => null);
    const saved = res?.ok ? readImport({ cashflowImport: await res.json().catch(() => null) }) : null;
    if (!saved) return false;
    setAccountRules(saved.rules);
    setTemplates(saved.templates);
    return true;
  }

  const setColumn = (key: keyof ColumnMap) => (value: string) => {
    setMap((prev) => ({ ...prev, [key]: value }));
    setChanged(new Set());
  };
  const pickCategory = (index: number, categoryId: string) => {
    setPicked((prev) => new Map(prev).set(index, categoryId));
    setByHand((prev) => new Set(prev).add(index));
  };
  const amountText = (amount: number | null) =>
    amount === null || !account ? "—" : formatAmount(amount, CURRENCY_SYMBOL[account.currency], currentDisplay(), { currency: account.currency });
  // Nothing is sent unless every row's category is one of its own type. The server checks this again.
  const missingCategory = ticked.some((row) => !row.categoryOptions.some((c) => c.id === row.categoryId));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import a CSV statement"
        className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-tint-peach text-fg"><AppIcon name="upload" size={16} /></span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-fg">Import a CSV statement</h2>
              <p className="truncate text-xs text-muted">{fileName || "Your file is read in this browser. Only the rows you tick are saved."}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-muted"><AppIcon name="close" size={16} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {done && <p role="status" className="flex items-center gap-2 rounded-2xl bg-container p-3 text-sm font-semibold text-on-container"><AppIcon name="success" size={16} />{done}</p>}

          {!headers.length && (
            <label
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files[0];
                if (file) readFile(file);
              }}
              className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed p-10 text-center transition-colors focus-within:border-accent hover:border-accent ${dragging ? "border-accent bg-container" : "border-line"}`}
            >
              <AppIcon name="upload" size={28} className="mb-2 text-muted" />
              <span className="text-sm font-semibold text-fg">Drop a bank or card statement here, or browse</span>
              <span className="mt-1 text-xs text-muted">A .csv file from your bank, up to 5 MB</span>
              <input
                type="file"
                accept=".csv,.txt,text/csv"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) readFile(file);
                }}
              />
            </label>
          )}

          {headers.length > 0 && (
            <fieldset disabled={importing || unsure} className="min-w-0 space-y-4">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                <Select label="Date column *" value={map.date} onChange={setColumn("date")} options={headers}><option value="">Choose…</option></Select>
                <Select label="Merchant / description *" value={map.description} onChange={setColumn("description")} options={headers}><option value="">Choose…</option></Select>
                <Select label={map.credit ? "Money out column *" : "Amount column *"} value={map.amount} onChange={setColumn("amount")} options={headers}><option value="">Choose…</option></Select>
                <Select label="Money in column (if separate)" value={map.credit} onChange={setColumn("credit")} options={headers}><option value="">None</option></Select>
                <Select label="Category column" value={map.category} onChange={setColumn("category")} options={headers}><option value="">Auto-assign</option></Select>
                <Select label="Add to account" value={accountId} onChange={setAccountId}>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
                </Select>
                <Select label="Dates are written" value={order} onChange={(value) => setDateOrder(value as DateOrder)}>
                  <option value="DMY">Day first (31/01/2026)</option>
                  <option value="MDY">Month first (01/31/2026)</option>
                </Select>
                {!map.credit && (
                  <Select label="Money out is shown as" value={moneyOut} onChange={(value) => setMoneyOut(value as MoneyOut)}>
                    <option value="negative">Negative (-45.00)</option>
                    <option value="positive">Positive (45.00)</option>
                  </Select>
                )}
                <Select label="Other spending goes to" value={fallbackOut} onChange={setFallbackOut}>
                  {spending.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
                <Select label="Other income goes to" value={fallbackIn} onChange={setFallbackIn}>
                  {income.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>

              {rows.length > 0 && (
                <div className="rounded-2xl border border-line">
                  <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-2 text-xs text-muted">
                    <label className="flex items-center gap-2 font-semibold text-fg">
                      <input type="checkbox" checked={canSelect.length > 0 && ticked.length === canSelect.length} onChange={toggleAll} className="h-4 w-4 accent-accent" />
                      {ticked.length} of {rows.length} selected
                    </label>
                    <span>{rows.filter((r) => r.duplicate).length} possible duplicates · {suggestions.size} possible refunds or transfers · {rows.filter((r) => r.problem).length} can&apos;t be read</span>
                  </div>
                  {(gaps.length > 0 || unreadable > 0 || repayments > 0) && (
                    <ul aria-label="Check this statement" className="flex flex-col gap-1 border-b border-line bg-tint-yellow px-3 py-2 text-xs text-fg">
                      {gaps.length > 0 && <li>The statement looks incomplete: its running balance doesn&apos;t follow on {gaps.slice(0, 3).map((gap) => gap.date).join(", ")}{gaps.length > 3 ? ` and ${gaps.length - 3} more` : ""}{gaps.length === 1 ? ` (${amountText(gaps[0].missing)} unaccounted for)` : ""}. Export it again, or add what&apos;s missing by hand.</li>}
                      {unreadable > 0 && <li>{unreadable} row{unreadable === 1 ? "" : "s"} can&apos;t be read and won&apos;t be added, so the balance will differ from the statement by them.</li>}
                      {repayments > 0 && <li>{repayments === 1 ? "One ticked row looks like a payment" : `${repayments} ticked rows look like payments`} to this card. Imported, they count as income: untick them and record a transfer from the account that paid.</li>}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 text-xs">
                    <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={onlyCheck} onChange={(e) => setOnlyCheck(e.target.checked)} className="h-4 w-4 accent-accent" />Only rows to check ({rows.filter(toCheck).length})</label>
                    <label className="ml-auto flex items-center gap-1.5 font-semibold">File the ticked rows under
                      <select value={bulk} onChange={(e) => { setBulk(""); if (e.target.value) setForTicked(e.target.value); }} className="max-w-[170px] rounded-full border border-line bg-surface px-2 py-1 outline-none focus:border-accent">
                        <option value="">Choose…</option>
                        <optgroup label="Spending">{spending.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
                        <optgroup label="Income">{income.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
                      </select>
                    </label>
                  </div>
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full min-w-[620px] text-left text-xs">
                      <thead className="sticky top-0 bg-surface text-muted">
                        <tr>
                          <th className="w-9 p-2"><span className="sr-only">Selected</span></th>
                          <th className="p-2 font-semibold">Date</th>
                          <th className="p-2 font-semibold">Description</th>
                          <th className="p-2 text-right font-semibold">Amount</th>
                          <th className="p-2 font-semibold">Category</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {shown.map((row) => (
                          <tr key={row.index} className={row.problem ? "text-muted" : "text-fg"}>
                            <td className="p-2">
                              <input type="checkbox" aria-label={`Include ${row.description || `row ${row.index + 1}`}`} disabled={!!row.problem} checked={isTicked(row)} onChange={() => toggle(row.index)} className="h-4 w-4 accent-accent" />
                            </td>
                            <td className="whitespace-nowrap p-2 tabular-nums">{row.date ?? "—"}</td>
                            <td className="max-w-[260px] p-2">
                              {/* The brand's logo or a letter, and under the raw line the merchant it was cleaned to. */}
                              <span className="flex min-w-0 items-center gap-2">
                                {row.description && <MerchantAvatar name={row.description} size={28} />}
                                <span className="min-w-0">
                                  <span className="block truncate">{row.description || "—"}</span>
                                  {row.description && cleanMerchantName(row.description) !== row.description.trim() && <span className="block truncate text-xs font-semibold text-muted">{cleanMerchantName(row.description)}</span>}
                                </span>
                              </span>
                              {row.problem &&<span className="font-semibold text-expense">{row.problem}</span>}
                              {row.duplicate && <span className="font-semibold text-muted">Already added? Tick it to add it anyway.</span>}
                              {row.repayment && isTicked(row) && <span className="block font-semibold text-muted">May be your payment to this card. If it is, untick it and record a transfer.</span>}
                              {gapAt.has(row.index) && <span className="block font-semibold text-muted">Rows seem to be missing before or after this one.</span>}
                              {suggestions.has(row.index) && (() => {
                                const s = suggestions.get(row.index)!;
                                return <span className="block font-semibold text-muted">{s.kind === "refund"
                                  ? `May refund ${s.description} (${amountText(s.amount)}, ${s.date})`
                                  : `May be your own transfer: ${s.description}, ${s.accountName}, ${s.date}. Untick it if it's already recorded.`}</span>;
                              })()}
                            </td>
                            <td className={`whitespace-nowrap p-2 text-right font-semibold tabular-nums ${row.type === "INCOME" ? "text-income" : ""}`}>
                              {row.type === "INCOME" ? "+" : ""}{amountText(row.amount)}
                            </td>
                            <td className="p-2">
                              {row.problem ? "—" : (
                                <select
                                  aria-label={`Category for ${row.description || `row ${row.index + 1}`}`}
                                  value={row.categoryId}
                                  onChange={(e) => pickCategory(row.index, e.target.value)}
                                  className="max-w-[160px] rounded-full border border-line bg-container px-2 py-1 text-xs font-semibold text-on-container outline-none focus:border-accent"
                                >
                                  {row.categoryOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </fieldset>
          )}

          {error && <p role="alert" className="flex items-center gap-2 rounded-2xl bg-expense/10 p-3 text-sm font-semibold text-expense"><AppIcon name="warning" size={16} />{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">
          {headers.length > 0 && (
            <label className="mr-auto flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={keepPicks} onChange={(e) => setKeepPicks(e.target.checked)} className="h-4 w-4 accent-accent" />Remember the categories I pick</label>
          )}
          {headers.length > 0 && remembered && <span className="text-xs text-muted">Read as last time</span>}
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-sm font-semibold text-fg hover:bg-surface-muted">{done ? "Close" : "Cancel"}</button>
          {headers.length > 0 && (
            <button type="button" onClick={importRows} disabled={importing || !ticked.length || !accountId || missingCategory} className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-on-accent disabled:opacity-50">
              {importing ? "Importing…" : `Import ${ticked.length} row${ticked.length === 1 ? "" : "s"}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
