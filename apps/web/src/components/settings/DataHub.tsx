"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  RefreshCw,
  Scale,
  Upload,
} from "@/components/icons/lucide";
import { matchCategoryRule } from "@/lib/categoryRules";

type TabMode = "bank_csv" | "health_csv" | "universal_backup";

interface AccountOption {
  id: string;
  name: string;
  currency: "USD" | "INR";
}

interface CategoryOption {
  id: string;
  name: string;
}

export function DataHub() {
  const [tab, setTab] = useState<TabMode>("bank_csv");

  return (
    <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)] sm:p-7" id="migration">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-tint-peach text-fg">
              <HardDrive size={16} />
            </span>
            <h2 className="text-lg font-bold text-fg">Centralized Data Migration Hub</h2>
          </div>
          <p className="mt-1 text-xs text-muted">
            Import statements from any bank or health app with instant duplicate prevention, or export a universal 1-click backup.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex rounded-full bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => setTab("bank_csv")}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              tab === "bank_csv" ? "bg-container text-on-container shadow-sm" : "text-muted hover:text-fg"
            }`}
          >
            <FileSpreadsheet size={14} />
            <span>Bank Statements</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("health_csv")}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              tab === "health_csv" ? "bg-container text-on-container shadow-sm" : "text-muted hover:text-fg"
            }`}
          >
            <Activity size={14} />
            <span>Health & Weight</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("universal_backup")}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              tab === "universal_backup" ? "bg-container text-on-container shadow-sm" : "text-muted hover:text-fg"
            }`}
          >
            <Download size={14} />
            <span>Universal Export</span>
          </button>
        </div>
      </div>

      {/* Tab Panels */}
      <div className="mt-6">
        {tab === "bank_csv" && <BankStatementImporter />}
        {tab === "health_csv" && <HealthCsvImporter />}
        {tab === "universal_backup" && <UniversalBackupExporter />}
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 1. Bank Statement CSV Importer
// -------------------------------------------------------------
function BankStatementImporter() {
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);

  // Column Mappings
  const [dateCol, setDateCol] = useState("");
  const [amountCol, setAmountCol] = useState("");
  const [descCol, setDescCol] = useState("");
  const [catCol, setCatCol] = useState("");

  // Target Settings
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [currency, setCurrency] = useState<"USD" | "INR">("USD");
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  // Existing transactions for duplicate check
  const [existingTxs, setExistingTxs] = useState<{ date: string; amount: number; description: string }[]>([]);

  // Status
  const [importing, setImporting] = useState(false);
  const [resultMessage, setResultMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    // Load accounts and categories
    Promise.all([
      fetch("/api/expenses/accounts").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/expenses/categories").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/expenses/transactions?take=200").then((r) => (r.ok ? r.json() : [])),
    ]).then(([accs, cats, txs]) => {
      setAccounts(accs);
      if (accs.length > 0) setSelectedAccount(accs[0].id);
      setCategories(cats);
      setExistingTxs(
        txs.map((t: { date: string; amount: number; description: string }) => ({
          date: t.date.slice(0, 10),
          amount: Math.abs(t.amount),
          description: t.description.toLowerCase().trim(),
        }))
      );
    });
  }, []);

  // Parse CSV
  function handleFile(file: File) {
    setFileName(file.name);
    setResultMessage(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = String(e.target?.result ?? "");
      parseCsvData(text);
    };
    reader.readAsText(file);
  }

  function parseCsvData(text: string) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;

    // Simple robust CSV line splitter handling quoted strings
    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let cur = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          inQuotes = !inQuotes;
        } else if ((c === "," || c === "\t" || c === ";") && !inQuotes) {
          result.push(cur.trim());
          cur = "";
        } else {
          cur += c;
        }
      }
      result.push(cur.trim());
      return result;
    };

    const headerRow = parseLine(lines[0]);
    setHeaders(headerRow);

    const rows: string[][] = [];
    for (let i = 1; i < lines.length; i++) {
      const row = parseLine(lines[i]);
      if (row.length >= 2) rows.push(row);
    }
    setRawRows(rows);

    // Auto-detect columns by keyword matching
    const findCol = (kw: string[]) =>
      headerRow.find((h) => kw.some((k) => h.toLowerCase().includes(k))) ?? "";

    setDateCol(findCol(["date", "time", "posted", "trans"]));
    setAmountCol(findCol(["amount", "total", "debit", "charge", "sum"]));
    setDescCol(findCol(["desc", "memo", "payee", "merchant", "details", "narrative"]));
    setCatCol(findCol(["cat", "type", "tag"]));
  }

  // Live preview & duplicate mapping
  const previewRows = rawRows.slice(0, 5).map((row, idx) => {
    const dIdx = headers.indexOf(dateCol);
    const aIdx = headers.indexOf(amountCol);
    const descIdx = headers.indexOf(descCol);
    const catIdx = headers.indexOf(catCol);

    const rawDate = dIdx >= 0 ? row[dIdx] : "";
    const rawAmt = aIdx >= 0 ? row[aIdx].replace(/[^0-9.-]/g, "") : "";
    const desc = descIdx >= 0 ? row[descIdx] : `Transaction ${idx + 1}`;
    const rawCat = catIdx >= 0 ? row[catIdx] : "";

    // Normalize date to YYYY-MM-DD
    let normalizedDate = "";
    if (rawDate) {
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) {
        normalizedDate = parsed.toISOString().slice(0, 10);
      }
    }

    const absAmount = Math.abs(Number(rawAmt) || 0);

    // Smart Auto-Categorization Rule
    const autoCat = matchCategoryRule(desc, categories);
    const resolvedCategory = autoCat?.categoryName ?? rawCat ?? "Uncategorized";

    // Duplicate Check
    const isDup = existingTxs.some(
      (et) =>
        et.date === normalizedDate &&
        Math.abs(et.amount - absAmount) < 0.01 &&
        (et.description.includes(desc.toLowerCase().slice(0, 8)) ||
          desc.toLowerCase().includes(et.description.slice(0, 8)))
    );

    return {
      date: normalizedDate || rawDate,
      amount: absAmount,
      description: desc,
      category: resolvedCategory,
      isDuplicate: isDup,
    };
  });

  async function executeImport() {
    if (!selectedAccount) {
      setResultMessage({ text: "Please select an account to assign transactions to.", ok: false });
      return;
    }
    if (!dateCol || !amountCol || !descCol) {
      setResultMessage({ text: "Please select Date, Amount, and Description columns.", ok: false });
      return;
    }

    setImporting(true);
    setResultMessage(null);

    const dIdx = headers.indexOf(dateCol);
    const aIdx = headers.indexOf(amountCol);
    const descIdx = headers.indexOf(descCol);
    const catIdx = headers.indexOf(catCol);

    let inserted = 0;
    let skipped = 0;

    for (const row of rawRows) {
      const rawDate = dIdx >= 0 ? row[dIdx] : "";
      const rawAmt = aIdx >= 0 ? row[aIdx].replace(/[^0-9.-]/g, "") : "";
      const desc = descIdx >= 0 ? row[descIdx] : "Bank Statement Item";
      const rawCat = catIdx >= 0 ? row[catIdx] : "";

      const parsedDate = new Date(rawDate);
      const dateStr = !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      const parsedNum = Number(rawAmt);
      if (Number.isNaN(parsedNum) || parsedNum === 0) continue;

      const absAmount = Math.abs(parsedNum);
      const isIncome = parsedNum > 0 && aIdx >= 0 && (row[aIdx].includes("+") || !row[aIdx].includes("-"));

      // Duplicate detection
      const isDup = existingTxs.some(
        (et) =>
          et.date === dateStr &&
          Math.abs(et.amount - absAmount) < 0.01 &&
          et.description.includes(desc.toLowerCase().slice(0, 8))
      );

      if (isDup && skipDuplicates) {
        skipped++;
        continue;
      }

      // Auto-categorize
      const ruleMatch = matchCategoryRule(desc, categories);
      let targetCatId: string | null = null;
      if (ruleMatch) {
        targetCatId = ruleMatch.categoryId;
      } else if (rawCat) {
        const found = categories.find((c) => c.name.toLowerCase() === rawCat.toLowerCase());
        if (found) targetCatId = found.id;
      }

      // Post transaction
      try {
        const res = await fetch("/api/expenses/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: isIncome ? "INCOME" : "EXPENSE",
            description: desc,
            amount: absAmount,
            date: dateStr,
            currency,
            accountId: selectedAccount,
            categoryId: targetCatId,
            tags: ["imported-statement"],
          }),
        });
        if (res.ok) inserted++;
      } catch {
        // Continue
      }
    }

    setImporting(false);
    setResultMessage({
      text: `Import complete! Successfully added ${inserted} transactions (${skipped} duplicate(s) prevented).`,
      ok: true,
    });
    setRawRows([]);
  }

  return (
    <div className="space-y-6">
      {/* Step 1: Dropzone */}
      <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center hover:border-accent transition-colors">
        <label className="flex flex-col items-center justify-center cursor-pointer">
          <Upload size={32} className="text-muted mb-2" />
          <span className="text-sm font-semibold text-fg">
            {fileName ? `File loaded: ${fileName}` : "Drop bank or credit card CSV here, or browse"}
          </span>
          <span className="mt-1 text-xs text-muted">Supports Chase, Amex, Capital One, Wells Fargo, HDFC, SBI statements</span>
          <input
            type="file"
            accept=".csv,.txt"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            className="hidden"
          />
        </label>
      </div>

      {headers.length > 0 && (
        <>
          {/* Step 2: Mapping Grid */}
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h3 className="text-sm font-bold text-fg mb-3">Map CSV Columns</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Date Column *</label>
                <select
                  value={dateCol}
                  onChange={(e) => setDateCol(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
                >
                  <option value="">Select column</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Amount Column *</label>
                <select
                  value={amountCol}
                  onChange={(e) => setAmountCol(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
                >
                  <option value="">Select column</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Description Column *</label>
                <select
                  value={descCol}
                  onChange={(e) => setDescCol(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
                >
                  <option value="">Select column</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Category (Optional)</label>
                <select
                  value={catCol}
                  onChange={(e) => setCatCol(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
                >
                  <option value="">Auto-Assign via Rules</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Target Account & Currency */}
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line/60 pt-4">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-muted mb-1">Target Account</label>
                <select
                  value={selectedAccount}
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-32">
                <label className="block text-xs font-semibold text-muted mb-1">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as "USD" | "INR")}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-5">
                <input
                  type="checkbox"
                  id="skipDups"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded text-accent focus:ring-accent"
                />
                <label htmlFor="skipDups" className="text-xs font-semibold text-fg cursor-pointer">
                  Prevent duplicates automatically
                </label>
              </div>
            </div>
          </div>

          {/* Step 3: 5-Row Live Preview Table */}
          <div className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-fg">Live Preview (First 5 Rows)</h3>
              <span className="text-xs text-muted">Total Rows: {rawRows.length}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="pb-2 font-semibold">Date</th>
                    <th className="pb-2 font-semibold">Description</th>
                    <th className="pb-2 font-semibold">Amount</th>
                    <th className="pb-2 font-semibold">Category</th>
                    <th className="pb-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {previewRows.map((p, idx) => (
                    <tr key={idx} className="hover:bg-surface-muted/30">
                      <td className="py-2.5 font-mono text-[11px] text-fg">{p.date || "—"}</td>
                      <td className="py-2.5 font-medium text-fg">{p.description}</td>
                      <td className="py-2.5 font-bold text-fg">
                        {currency === "INR" ? "₹" : "$"}
                        {p.amount.toFixed(2)}
                      </td>
                      <td className="py-2.5">
                        <span className="rounded-full bg-container px-2.5 py-0.5 text-[10px] font-semibold text-on-container">
                          {p.category}
                        </span>
                      </td>
                      <td className="py-2.5">
                        {p.isDuplicate ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-tint-yellow px-2 py-0.5 text-[10px] font-bold text-fg">
                            <AlertTriangle size={10} /> Duplicate
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-container px-2 py-0.5 text-[10px] font-bold text-on-container">
                            <CheckCircle2 size={10} /> Verified
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Commit Button */}
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={executeImport}
                disabled={importing}
                className="hit inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold text-on-accent hover:opacity-90 active:scale-95 transition-all shadow-sm disabled:opacity-50"
              >
                {importing ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />}
                <span>{importing ? "Importing…" : `Commit ${rawRows.length} Rows to Database`}</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Result Alert */}
      {resultMessage && (
        <div
          className={`flex items-center gap-2 rounded-2xl p-4 text-xs font-semibold ${
            resultMessage.ok
              ? "bg-container text-on-container border border-outline/20"
              : "bg-expense/10 text-expense border border-expense/20"
          }`}
        >
          {resultMessage.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{resultMessage.text}</span>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 2. Health & Weigh-in CSV Importer
// -------------------------------------------------------------
function HealthCsvImporter() {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<{ date: string; weightKg: number; fatPct: number | null }[]>([]);
  const [unit, setUnit] = useState<"kg" | "lbs">("kg");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  function handleFile(file: File) {
    setFileName(file.name);
    setResult(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = String(e.target?.result ?? "");
      parseHealthCsv(text);
    };
    reader.readAsText(file);
  }

  function parseHealthCsv(text: string) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;

    const headers = lines[0].toLowerCase().split(",");
    const dateIdx = headers.findIndex((h) => h.includes("date") || h.includes("time") || h.includes("day"));
    const weightIdx = headers.findIndex((h) => h.includes("weight") || h.includes("kg") || h.includes("mass") || h.includes("lbs"));
    const fatIdx = headers.findIndex((h) => h.includes("fat") || h.includes("pct") || h.includes("%"));

    const parsed: { date: string; weightKg: number; fatPct: number | null }[] = [];

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim());
      const rawDate = dateIdx >= 0 ? parts[dateIdx] : "";
      const rawWeight = weightIdx >= 0 ? parts[weightIdx].replace(/[^0-9.]/g, "") : "";
      const rawFat = fatIdx >= 0 ? parts[fatIdx].replace(/[^0-9.]/g, "") : "";

      if (!rawDate || !rawWeight) continue;

      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) continue;

      let w = Number(rawWeight);
      if (unit === "lbs" || w > 140) {
        w = w * 0.45359237;
      }

      parsed.push({
        date: d.toISOString().slice(0, 10),
        weightKg: Number(w.toFixed(1)),
        fatPct: rawFat ? Number(rawFat) : null,
      });
    }

    setRows(parsed);
  }

  async function executeHealthImport() {
    setImporting(true);
    let count = 0;
    for (const r of rows) {
      try {
        const res = await fetch("/api/fitness/body", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: r.date,
            weightKg: r.weightKg,
            bodyFatPct: r.fatPct,
          }),
        });
        if (res.ok) count++;
      } catch {
        // continue
      }
    }
    setImporting(false);
    setResult(`Successfully imported ${count} health weigh-in logs into your timeline.`);
    setRows([]);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center hover:border-accent transition-colors">
        <label className="flex flex-col items-center justify-center cursor-pointer">
          <Scale size={32} className="text-muted mb-2" />
          <span className="text-sm font-semibold text-fg">
            {fileName ? `File loaded: ${fileName}` : "Drop Apple Health, Withings, or Garmin CSV here"}
          </span>
          <span className="mt-1 text-xs text-muted">Supports historical weigh-ins and body fat % logs</span>
          <input
            type="file"
            accept=".csv,.txt"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            className="hidden"
          />
        </label>
      </div>

      {rows.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-fg">Preview Health Logs ({rows.length} records)</h3>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">Source Unit:</span>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as "kg" | "lbs")}
                className="rounded-lg border border-line bg-surface px-2 py-1 text-xs font-semibold text-fg"
              >
                <option value="kg">kg</option>
                <option value="lbs">lbs</option>
              </select>
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="pb-1.5 font-semibold">Date</th>
                  <th className="pb-1.5 font-semibold">Weight</th>
                  <th className="pb-1.5 font-semibold">Body Fat %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {rows.slice(0, 10).map((r, i) => (
                  <tr key={i}>
                    <td className="py-1.5 font-mono text-[11px] text-fg">{r.date}</td>
                    <td className="py-1.5 font-bold text-fg">{r.weightKg} kg</td>
                    <td className="py-1.5 text-muted">{r.fatPct != null ? `${r.fatPct}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={executeHealthImport}
              disabled={importing}
              className="hit inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold text-on-accent hover:opacity-90 active:scale-95 transition-all shadow-sm disabled:opacity-50"
            >
              <Upload size={14} />
              <span>{importing ? "Importing…" : `Commit ${rows.length} Weigh-in Records`}</span>
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="flex items-center gap-2 rounded-2xl bg-container p-4 text-xs font-semibold text-on-container border border-outline/20">
          <CheckCircle2 size={16} />
          <span>{result}</span>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 3. Universal Backup Exporter
// -------------------------------------------------------------
function UniversalBackupExporter() {
  const [downloading, setDownloading] = useState(false);

  async function downloadUniversalBackup() {
    setDownloading(true);
    try {
      const [txs, accounts, categories, bodyLogs, dexa, notes, trips] = await Promise.all([
        fetch("/api/expenses/transactions?take=2000").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/expenses/accounts").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/expenses/categories").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/fitness/body").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/fitness/dexa").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/fitness/notes").then((r) => (r.ok ? r.json() : [])),
        fetch("/api/trips").then((r) => (r.ok ? r.json() : [])),
      ]);

      const backupPackage = {
        app: "Sarvam Maya Core",
        schemaVersion: "2.0.0",
        exportDate: new Date().toISOString(),
        summary: {
          transactionsCount: txs.length,
          accountsCount: accounts.length,
          categoriesCount: categories.length,
          weighInsCount: bodyLogs.length,
          dexaScansCount: dexa.length,
          fitnessNotesCount: notes.length,
          tripsCount: trips.length,
        },
        data: {
          finance: { transactions: txs, accounts, categories },
          fitness: { bodyLogs, dexa, notes },
          trips,
        },
      };

      const blob = new Blob([JSON.stringify(backupPackage, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `maya_universal_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert("Failed to package universal backup. Check connection.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-7">
        <div className="flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-tint-peach text-fg">
            <FileText size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-fg">Complete Self-Hosted JSON Archive</h3>
            <p className="mt-1 text-xs text-muted leading-relaxed">
              Downloads an unencrypted, complete package containing all your transactions, subscriptions, bank accounts,
              body weigh-in logs, DEXA scans, workout notes, and trip envelopes. Completely private, generated in your browser.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={downloadUniversalBackup}
                disabled={downloading}
                className="hit inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold text-on-accent hover:opacity-90 active:scale-95 transition-all shadow-sm disabled:opacity-50"
              >
                {downloading ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                <span>{downloading ? "Packaging Archive…" : "Download Universal Backup (.json)"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
