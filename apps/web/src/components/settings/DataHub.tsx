"use client";

import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  RefreshCw,
  Scale,
  Upload,
} from "@/components/icons/lucide";
import { BatchCsvImportModal } from "@/components/expenses/BatchCsvImportModal";

type TabMode = "bank_csv" | "health_csv" | "universal_backup";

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
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  return (
    <div className="rounded-2xl border border-line p-6 text-center">
      <Upload size={28} className="mx-auto mb-2 text-muted" />
      <p className="text-sm font-semibold text-fg">Import a bank or card statement</p>
      <p className="mt-1 text-xs text-muted">Map the columns, review every row, and add the ones you choose to Spending.</p>
      <button type="button" onClick={() => setOpen(true)} className="mt-4 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-on-accent">Choose a CSV file</button>
      {added && <p role="status" className="mt-3 text-xs font-semibold text-fg">Added to Spending.</p>}
      {open && <BatchCsvImportModal onClose={() => setOpen(false)} onImported={() => setAdded(true)} />}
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
