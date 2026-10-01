"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { listContainer, listItem, pageEnter } from "@/lib/motion";
import { EXPIRING_SOON_DAYS, IDENTITY_STATUSES, type ExpiryKind, type IdentityStatus } from "@/lib/identityTypes";
import { Card } from "@/components/ui/Card";
import { ScanButton } from "@/components/ui/ScanButton";
import { dayFirstLocale, parseIdDocument } from "@/lib/scan";
import { IconChip } from "@/components/ui/IconChip";

interface SavedRecord {
  id: string;
  identityType: string;
  idNumber: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  expiryKind: ExpiryKind;
  status: IdentityStatus | null;
}

interface Row {
  key: string; // stable React key
  identityType: string;
  savedId: string | null;
  idNumber: string;
  issueDate: string; // yyyy-mm-dd or ""
  expiryDate: string;
  expiryKind: ExpiryKind;
  status: IdentityStatus | "";
}

const dateOnly = (value: string | null) => (value ? value.slice(0, 10) : "");
const snapshot = (row: Row) => JSON.stringify([row.identityType.trim(), row.idNumber, row.issueDate, row.expiryDate, row.expiryKind, row.status]);
const isBlank = (row: Row) => !row.idNumber && !row.issueDate && !row.expiryDate && row.expiryKind === "date" && !row.status;

function toRow(record: SavedRecord): Row {
  return {
    key: record.id,
    identityType: record.identityType,
    savedId: record.id,
    idNumber: record.idNumber ?? "",
    issueDate: dateOnly(record.issueDate),
    expiryDate: dateOnly(record.expiryDate),
    expiryKind: record.expiryKind,
    status: record.status ?? "",
  };
}

const daysUntil = (expiryDate: string, today: string) => (Date.parse(expiryDate) - Date.parse(today)) / 86_400_000;

// A saved "Active" whose date has since passed shows as Expired without anyone re-saving.
function effectiveStatus(row: Row, today: string): IdentityStatus | "" {
  if (row.status === "Active" && row.expiryKind === "date" && row.expiryDate && today && daysUntil(row.expiryDate, today) < 0) return "Expired";
  return row.status;
}

// Status that follows the expiry choice; the user can still override it from the dropdown.
function suggestStatus(row: Row, today: string): Row["status"] {
  if (row.expiryKind === "never") return "Never expires";
  if (row.expiryKind === "date" && row.expiryDate && today) return daysUntil(row.expiryDate, today) < 0 ? "Expired" : "Active";
  return row.status === "Never expires" ? "" : row.status;
}

const inputClass = "w-full rounded-card border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none focus:border-accent";
const statusTone: Record<string, string> = {
  Active: "bg-emerald-100 text-emerald-800",
  "Never expires": "bg-accent-soft text-accent",
  Expired: "bg-red-100 text-red-700",
};

export default function IdentityPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [baseline, setBaseline] = useState<Record<string, string>>({});
  const [customTypes, setCustomTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [today, setToday] = useState("");
  const [scannedKey, setScannedKey] = useState<string | null>(null);
  const nextKey = useRef(0);

  useEffect(() => {
    // Local calendar date, set after mount so server and client markup never disagree.
    const now = new Date();
    setToday(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
    load();
  }, []);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/identity");
    if (res.ok) {
      const data: { records: SavedRecord[]; customTypes: string[] } = await res.json();
      const built = data.records.map(toRow);
      setRows(built);
      setBaseline(Object.fromEntries(built.map((row) => [row.key, snapshot(row)])));
      setCustomTypes(data.customTypes);
    } else {
      setLoadError(res.status === 403 ? "You don't have access to this module." : "Could not load your records.");
    }
    setLoading(false);
  }

  const changed = rows.filter((row) => snapshot(row) !== baseline[row.key]);
  const dirty = changed.length > 0;

  // Warn on tab close / reload while there are unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const typeCounts = new Map<string, number>();
  for (const row of rows) {
    const name = row.identityType.trim().toLowerCase();
    if (name) typeCounts.set(name, (typeCounts.get(name) ?? 0) + 1);
  }
  const isDuplicate = (row: Row) => (typeCounts.get(row.identityType.trim().toLowerCase()) ?? 0) > 1;
  const hasDuplicate = rows.some(isDuplicate);
  const missingType = rows.some((row) => !row.identityType.trim() && !isBlank(row));

  const update = (key: string, patch: Partial<Row>, followExpiry = false) => {
    setResult(null);
    setRows((current) =>
      current.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...patch };
        return followExpiry ? { ...next, status: suggestStatus(next, today) } : next;
      }),
    );
  };

  // Scan a document photo: fill the row of the same type (or a new row). Nothing is saved until you press Save.
  function applyScan(text: string) {
    const scan = parseIdDocument(text, dayFirstLocale());
    if (!scan.number && !scan.expiryDate && !scan.issueDate) return "Couldn't find a number or dates on it. Try a closer photo.";
    const sameType = (row: Row) => !!scan.type && row.identityType.trim().toLowerCase().slice(0, 5) === scan.type.toLowerCase().slice(0, 5);
    const target = rows.find(sameType);
    const patch: Partial<Row> = {
      ...(scan.number ? { idNumber: scan.number } : {}),
      ...(scan.issueDate ? { issueDate: scan.issueDate } : {}),
      ...(scan.expiryDate ? { expiryDate: scan.expiryDate, expiryKind: "date" as ExpiryKind } : {}),
    };
    let key = target?.key;
    if (key) update(key, patch, !!scan.expiryDate);
    else {
      key = `new-${nextKey.current++}`;
      const blank: Row = { key, identityType: scan.type ?? "", savedId: null, idNumber: "", issueDate: "", expiryDate: "", expiryKind: "date", status: "" };
      const row = { ...blank, ...patch };
      setRows((current) => [...current, { ...row, status: suggestStatus(row, today) }]);
      setBaseline((current) => ({ ...current, [key!]: snapshot(blank) }));
    }
    setScannedKey(key);
    const found = [scan.number && "number", scan.issueDate && "issue date", scan.expiryDate && "expiry"].filter(Boolean).join(", ");
    return `${target ? "Updated" : "Added"} ${scan.type ?? "a document"}${scan.fromMrz ? " (read from the passport code)" : ""}: ${found}. Check the highlighted row, then Save.`;
  }

  function addRow() {
    const key = `new-${nextKey.current++}`;
    const row: Row = { key, identityType: "", savedId: null, idNumber: "", issueDate: "", expiryDate: "", expiryKind: "date", status: "" };
    setRows((current) => [...current, row]);
    setBaseline((current) => ({ ...current, [key]: snapshot(row) }));
  }

  async function removeRow(row: Row) {
    if (row.savedId) {
      const res = await fetch(`/api/identity?id=${encodeURIComponent(row.savedId)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setResult({ ok: false, message: data.error ?? "Could not delete the row." });
        return;
      }
      setCustomTypes((current) => (current.includes(row.identityType) ? current : [...current, row.identityType]));
    }
    setResult(null);
    setRows((current) => current.filter((r) => r.key !== row.key));
  }

  async function save() {
    setSaving(true);
    setResult(null);
    const payload = rows.flatMap((row, index) =>
      snapshot(row) !== baseline[row.key] && row.identityType.trim()
        ? [{ identityType: row.identityType.trim(), idNumber: row.idNumber || null, issueDate: row.issueDate || null, expiryDate: row.expiryKind === "date" ? row.expiryDate || null : null, expiryKind: row.expiryKind, status: row.status || null, sortOrder: index }]
        : [],
    );
    const res = await fetch("/api/identity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const records: SavedRecord[] = data.records;
      const nextRows = rows.map((row) => {
        const saved = records.find((record) => record.identityType.toLowerCase() === row.identityType.trim().toLowerCase());
        return { ...row, identityType: row.identityType.trim(), savedId: saved?.id ?? null };
      });
      setRows(nextRows);
      setBaseline(Object.fromEntries(nextRows.map((row) => [row.key, snapshot(row)])));
      setCustomTypes(Array.from(new Set([...customTypes, ...records.map((r) => r.identityType)])));
      setResult({ ok: true, message: "Saved." });
    } else {
      setResult({ ok: false, message: data.error ?? "Could not save your changes." });
    }
    setSaving(false);
  }

  const shown = rows.map((row) => effectiveStatus(row, today));
  const expiredCount = shown.filter((status) => status === "Expired").length;
  const soonCount = rows.filter((row, i) => shown[i] !== "Expired" && row.expiryKind === "date" && row.expiryDate && today && daysUntil(row.expiryDate, today) <= EXPIRING_SOON_DAYS).length;
  const presentTypes = new Set(rows.map((row) => row.identityType.trim().toLowerCase()));
  const suggestions = customTypes.filter((type) => !presentTypes.has(type.toLowerCase()));

  return (
    <motion.div {...pageEnter} className="flex flex-col gap-6 p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <IconChip icon="identity" tint="lilac" size={20} />
          <div>
            <h1 className="text-3xl font-bold">Identity &amp; Legal</h1>
            <p className="text-sm text-gray-500">Which documents are about to expire, and what is the number.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ScanButton label="Scan a document" onText={applyScan} />
          {result && <span role="status" className={`text-sm ${result.ok ? "text-emerald-700" : "text-red-700"}`}>{result.message}</span>}
          <button
            onClick={save}
            disabled={!dirty || saving || hasDuplicate || missingType}
            className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {(expiredCount > 0 || soonCount > 0) && (
        <p className="text-sm text-gray-500">
          {expiredCount > 0 && <span className="font-medium text-red-700">{expiredCount} expired</span>}
          {expiredCount > 0 && soonCount > 0 && " · "}
          {soonCount > 0 && <span className="font-medium text-amber-800">{soonCount} expiring within {EXPIRING_SOON_DAYS} days</span>}
        </p>
      )}

      <Card tint="lilac" padding="compact">
        {loading ? (
          <div className="p-6 text-sm text-gray-500">Loading…</div>
        ) : loadError ? (
          <div className="p-6 text-sm text-red-700">{loadError}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-gray-500">
                  <th className="border border-surface-muted px-4 py-2 font-medium">Identity Type</th>
                  <th className="border border-surface-muted px-4 py-2 font-medium">ID Number</th>
                  <th className="border border-surface-muted px-4 py-2 font-medium">Issue Date</th>
                  <th className="border border-surface-muted px-4 py-2 font-medium">Expiry Date</th>
                  <th className="border border-surface-muted px-4 py-2 font-medium">Status</th>
                  <th className="w-12 border border-surface-muted px-2 py-2"><span className="sr-only">Delete</span></th>
                </tr>
              </thead>
              <motion.tbody variants={listContainer} initial="initial" animate="animate">
                {rows.map((row, index) => {
                  const duplicate = isDuplicate(row);
                  const badDates = row.expiryKind === "date" && row.issueDate && row.expiryDate && row.expiryDate < row.issueDate;
                  const days = row.expiryKind === "date" && row.expiryDate && today ? daysUntil(row.expiryDate, today) : null;
                  const label = row.identityType || "new row";
                  return (
                    <motion.tr key={row.key} variants={listItem} className={`align-top transition-colors ${scannedKey === row.key ? "bg-accent/10 outline outline-2 -outline-offset-2 outline-accent" : ""}`}>
                      <td className="border border-surface-muted px-4 py-2">
                        <input
                          list="identity-suggestions"
                          value={row.identityType}
                          onChange={(event) => update(row.key, { identityType: event.target.value })}
                          placeholder="e.g. Passport"
                          aria-label="Identity type"
                          aria-invalid={duplicate}
                          className={inputClass}
                        />
                        {duplicate && <p className="mt-1 text-xs text-red-700">Already in the table.</p>}
                      </td>
                      <td className="border border-surface-muted px-4 py-2">
                        <input
                          value={row.idNumber}
                          onChange={(event) => update(row.key, { idNumber: event.target.value })}
                                                    aria-label={`${label} ID number`}
                          autoComplete="off"
                          className={inputClass}
                        />
                      </td>
                      <td className="border border-surface-muted px-4 py-2">
                        <input
                          type="date"
                          value={row.issueDate}
                          onChange={(event) => update(row.key, { issueDate: event.target.value })}
                          aria-label={`${label} issue date`}
                          className={`${inputClass} ${row.issueDate ? "" : "text-gray-300"}`}
                        />
                      </td>
                      <td className="border border-surface-muted px-4 py-2">
                        <div className="flex items-center gap-2">
                          <select
                            value={row.expiryKind}
                            onChange={(event) => update(row.key, { expiryKind: event.target.value as ExpiryKind, expiryDate: "" }, true)}
                            aria-label={`${label} expiry option`}
                            className="w-36 shrink-0 rounded-card border border-surface-muted bg-transparent px-2 py-2 text-sm outline-none focus:border-accent"
                          >
                            <option value="date">Set a date</option>
                            <option value="never">Never expires</option>
                            <option value="na">Not applicable</option>
                          </select>
                          {row.expiryKind === "date" && (
                            <input
                              type="date"
                              value={row.expiryDate}
                              onChange={(event) => update(row.key, { expiryDate: event.target.value }, true)}
                              aria-label={`${label} expiry date`}
                              aria-invalid={Boolean(badDates)}
                              className={`${inputClass} ${row.expiryDate ? "" : "text-gray-300"}`}
                            />
                          )}
                        </div>
                        {badDates && <p className="mt-1 text-xs text-red-700">Expiry is before issue.</p>}
                        {days !== null && days >= 0 && days <= EXPIRING_SOON_DAYS && <p className="mt-1 text-xs font-medium text-amber-800">Expires in {days} {days === 1 ? "day" : "days"}</p>}
                      </td>
                      <td className="border border-surface-muted px-4 py-2">
                        <select
                          value={shown[index]}
                          onChange={(event) => update(row.key, { status: event.target.value as Row["status"] })}
                          aria-label={`${label} status`}
                          className={`w-36 rounded-full border border-transparent px-3 py-2 text-sm font-medium outline-none focus:border-accent ${statusTone[shown[index]] ?? "bg-surface-muted text-gray-500"}`}
                        >
                          <option value="">Select…</option>
                          {IDENTITY_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                        </select>
                      </td>
                      <td className="border border-surface-muted px-2 py-2">
                        <button type="button" onClick={() => removeRow(row)} aria-label={`Delete ${label}`} className="grid h-9 w-9 place-items-center rounded-card text-gray-500 hover:bg-surface-muted hover:text-red-700">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </motion.tr>
                  );
                })}
              </motion.tbody>
            </table>
            {rows.length === 0 && <p className="px-4 py-6 text-sm text-gray-500">No documents yet. Use Add row to record your first one.</p>}
            <datalist id="identity-suggestions">
              {suggestions.map((type) => <option key={type} value={type} />)}
            </datalist>
          </div>
        )}
        {!loading && !loadError && (
          <div className="border-t border-surface-muted px-4 pt-3">
            <button type="button" onClick={addRow} className="flex items-center gap-2 rounded-card px-3 py-2 text-sm font-medium text-accent hover:bg-surface-muted">
              <Plus size={16} />
              Add row
            </button>
          </div>
        )}
      </Card>
    </motion.div>
  );
}
