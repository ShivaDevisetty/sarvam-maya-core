"use client";

import { useState } from "react";
import { CheckCircle2, Scale, Upload } from "@/components/icons/lucide";

// Fitness › import past weigh-ins from a CSV (Settings › Modules › Fitness). It was one tab of Data & Storage's old
// "Data Migration Hub" until 2026-11-20; that Hub's statement import and JSON archive repeated Cashflow's importer and
// Export everything, so only this part was kept.
export function WeighInCsvImport() {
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
