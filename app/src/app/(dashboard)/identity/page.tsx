"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { FolderOpen, Plus, ShieldCheck } from "lucide-react";
import { pageEnter } from "@/lib/motion";
import { IDENTITY_FOLDER, type ExpiryKind } from "@/lib/identityTypes";
import { dayFirstLocale, parseIdDocument } from "@/lib/scan";
import { IconChip } from "@/components/ui/IconChip";
import { ScanButton } from "@/components/ui/ScanButton";
import { FileViewer } from "@/components/files/FilePreview";
import { DocumentCard, docStatus, type DocRow, type Proof } from "@/components/identity/DocumentCard";

// Identity & Legal: one card per document. Nothing is saved until that card's Save is pressed; photos/PDFs of the
// document ("proof") go to Files › Photos (or Documents) › Identity & Legal and stay linked to the card.

type SavedRecord = { id: string; identityType: string; idNumber: string | null; issueDate: string | null; expiryDate: string | null; expiryKind: ExpiryKind; proofs: Proof[] };
type Filter = "all" | "Expired" | "Expiring soon" | "Active" | "Never expires";
const FILTERS: Filter[] = ["all", "Expired", "Expiring soon", "Active", "Never expires"];
const COMMON_TYPES = ["Passport", "Visa", "Driver's License", "PAN Card", "Aadhar", "Green Card", "Social Security", "Health Insurance", "Birth Certificate", "Voter ID"];

const day = (value: string | null) => (value ? value.slice(0, 10) : "");
const toRow = (r: SavedRecord): DocRow => ({ key: r.id, savedId: r.id, identityType: r.identityType, idNumber: r.idNumber ?? "", issueDate: day(r.issueDate), expiryDate: day(r.expiryDate), expiryKind: r.expiryKind, proofs: r.proofs ?? [] });
// What "unsaved" compares (photos save on their own, so they're not part of it).
const snapshot = (r: DocRow) => JSON.stringify([r.identityType.trim(), r.idNumber.trim(), r.issueDate, r.expiryKind === "date" ? r.expiryDate : "", r.expiryKind]);
// The stored status follows the dates (see docStatus); "Expiring soon" is still Active.
const storedStatus = (r: DocRow, today: string) => { const s = docStatus(r, today).label; return s === "Expiring soon" ? "Active" : s === "No expiry date" ? null : s; };

export default function IdentityPage() {
  const [rows, setRows] = useState<DocRow[]>([]);
  const [baseline, setBaseline] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [today, setToday] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [highlight, setHighlight] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ key: string; index: number } | null>(null);
  const nextKey = useRef(0);

  useEffect(() => {
    // Local calendar date, set after mount so server and browser markup agree.
    const now = new Date();
    setToday(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
    (async () => {
      const res = await fetch("/api/identity");
      if (res.ok) {
        const data: { records: SavedRecord[] } = await res.json();
        const built = data.records.map(toRow);
        setRows(built);
        setBaseline(Object.fromEntries(built.map((r) => [r.key, snapshot(r)])));
      } else setLoadError(res.status === 403 ? "You don't have access to this module." : "Could not load your documents.");
      setLoading(false);
    })();
  }, []);
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(null), 6000); return () => clearTimeout(t); }, [message]);

  const isDirty = (r: DocRow) => !r.savedId || snapshot(r) !== baseline[r.key];
  const unsaved = rows.filter((r) => isDirty(r) && (r.savedId || r.identityType.trim() || r.idNumber || r.issueDate || r.expiryDate)).length;
  // Warn before closing the tab with unsaved cards.
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const typeCount = useMemo(() => { const m = new Map<string, number>(); for (const r of rows) { const k = r.identityType.trim().toLowerCase(); if (k) m.set(k, (m.get(k) ?? 0) + 1); } return m; }, [rows]);
  const isDuplicate = (r: DocRow) => (typeCount.get(r.identityType.trim().toLowerCase()) ?? 0) > 1;
  const statusOf = (r: DocRow) => docStatus(r, today).label;
  const count = (f: Filter) => (f === "all" ? rows.length : rows.filter((r) => statusOf(r) === f).length);
  const shown = rows.filter((r) => filter === "all" || statusOf(r) === filter || !r.savedId);

  const update = (key: string, patch: Partial<DocRow>) => { setMessage(null); setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r))); };

  function addDocument(prefill: Partial<DocRow> = {}) {
    const key = `new-${nextKey.current++}`;
    setRows((current) => [{ key, savedId: null, identityType: "", idNumber: "", issueDate: "", expiryDate: "", expiryKind: "date", proofs: [], ...prefill }, ...current]);
    setFilter("all");
    setHighlight(key);
    return key;
  }

  // Save one card. Returns the saved record id, or null when it couldn't be saved.
  async function saveRow(row: DocRow): Promise<string | null> {
    const type = row.identityType.trim();
    if (!type) { setMessage({ ok: false, text: "Give the document a name first, e.g. Passport." }); return null; }
    if (isDuplicate(row)) { setMessage({ ok: false, text: `You already have a "${type}".` }); return null; }
    if (!row.idNumber.trim() && !row.issueDate && !row.expiryDate && row.expiryKind === "date") { setMessage({ ok: false, text: `Add a number or a date to ${type} before saving.` }); return null; }
    const fields = { identityType: type, idNumber: row.idNumber.trim() || null, issueDate: row.issueDate || null, expiryDate: row.expiryKind === "date" ? row.expiryDate || null : null, expiryKind: row.expiryKind, status: storedStatus(row, today) };
    setSavingKey(row.key);
    const res = row.savedId
      ? await fetch("/api/identity", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.savedId, ...fields }) })
      : await fetch("/api/identity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify([{ ...fields, sortOrder: rows.length }]) });
    const data = await res.json().catch(() => ({}));
    setSavingKey(null);
    if (!res.ok) { setMessage({ ok: false, text: data.error ?? `Couldn't save ${type}.` }); return null; }
    const saved: SavedRecord | undefined = row.savedId ? data : (data.records as SavedRecord[]).find((r) => r.identityType.toLowerCase() === type.toLowerCase());
    if (!saved) { setMessage({ ok: false, text: `Couldn't save ${type}.` }); return null; }
    const next = { ...toRow(saved), key: row.key, proofs: saved.proofs ?? row.proofs };
    setRows((current) => current.map((r) => (r.key === row.key ? next : r)));
    setBaseline((current) => ({ ...current, [row.key]: snapshot(next) }));
    setMessage({ ok: true, text: `${type} saved.` });
    return saved.id;
  }

  async function deleteRow(row: DocRow) {
    if (!row.savedId) { setRows((current) => current.filter((r) => r.key !== row.key)); return; }
    const photos = row.proofs.length ? ` Its ${row.proofs.length === 1 ? "photo stays" : `${row.proofs.length} photos stay`} in Files › ${IDENTITY_FOLDER}.` : "";
    if (!window.confirm(`Delete ${row.identityType}?${photos}`)) return;
    const res = await fetch(`/api/identity?id=${encodeURIComponent(row.savedId)}`, { method: "DELETE" });
    if (!res.ok) { setMessage({ ok: false, text: (await res.json().catch(() => ({}))).error ?? "Couldn't delete it." }); return; }
    setRows((current) => current.filter((r) => r.key !== row.key));
    setMessage({ ok: true, text: `${row.identityType} deleted.` });
  }

  // Add photos/PDFs: an unsaved card is saved first (proofs need a saved document to belong to).
  async function addProofs(row: DocRow, files: File[]) {
    const id = row.savedId && !isDirty(row) ? row.savedId : await saveRow(row);
    if (!id) return;
    const body = new FormData();
    files.forEach((f) => body.append("files", f));
    const res = await fetch(`/api/identity/${id}/proofs`, { method: "POST", body });
    const data = await res.json().catch(() => null);
    if (!res.ok) { setMessage({ ok: false, text: data?.error ?? "Couldn't add the photo." }); return; }
    setRows((current) => current.map((r) => (r.key === row.key ? { ...r, proofs: [...(data as Proof[]), ...r.proofs] } : r)));
    const where = (data as Proof[]).every((f) => f.category === "PHOTO") ? "Photos" : (data as Proof[]).every((f) => f.category === "DOCUMENT") ? "Documents" : "Photos and Documents";
    setMessage({ ok: true, text: `Added ${files.length === 1 ? "1 proof" : `${files.length} proofs`} to ${row.identityType.trim()}. Saved in Files › ${where} › ${IDENTITY_FOLDER}.` });
  }

  async function removeProof(row: DocRow, proof: Proof) {
    if (!row.savedId) return;
    const res = await fetch(`/api/identity/${row.savedId}/proofs?fileId=${proof.id}`, { method: "DELETE" });
    if (res.ok) {
      setRows((current) => current.map((r) => (r.key === row.key ? { ...r, proofs: r.proofs.filter((p) => p.id !== proof.id) } : r)));
      setMessage({ ok: true, text: `Removed from ${row.identityType}. The file is still in Files › ${IDENTITY_FOLDER}.` });
    }
  }

  // Scan a document photo: fill the card of the same type (or a new card). Nothing is saved until Save.
  function applyScan(text: string) {
    const scan = parseIdDocument(text, dayFirstLocale());
    if (!scan.number && !scan.expiryDate && !scan.issueDate) return "Couldn't find a number or dates on it. Try a closer photo.";
    const patch: Partial<DocRow> = { ...(scan.number ? { idNumber: scan.number } : {}), ...(scan.issueDate ? { issueDate: scan.issueDate } : {}), ...(scan.expiryDate ? { expiryDate: scan.expiryDate, expiryKind: "date" as ExpiryKind } : {}) };
    const target = scan.type ? rows.find((r) => r.identityType.trim().toLowerCase().slice(0, 5) === scan.type!.toLowerCase().slice(0, 5)) : undefined;
    if (target) { update(target.key, patch); setHighlight(target.key); setFilter("all"); }
    else addDocument({ identityType: scan.type ?? "", ...patch });
    const found = [scan.number && "number", scan.issueDate && "issue date", scan.expiryDate && "expiry"].filter(Boolean).join(", ");
    return `${target ? "Updated" : "Added"} ${scan.type ?? "a document"}${scan.fromMrz ? " (read from the passport code)" : ""}: ${found}. Check it, then press Save on the card.`;
  }

  const viewerRow = viewer ? rows.find((r) => r.key === viewer.key) : null;
  const presentTypes = new Set(rows.map((r) => r.identityType.trim().toLowerCase()));

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <IconChip icon="identity" tint="lilac" size={20} />
          <div>
            <h1 className="text-3xl font-bold">Identity &amp; Legal</h1>
            <p className="text-sm text-gray-500">Your documents, their numbers and when they expire. Proof photos are kept in <Link href={`/files?cat=PHOTO&folder=${encodeURIComponent(IDENTITY_FOLDER)}`} className="font-medium text-accent hover:underline">Files › Photos › {IDENTITY_FOLDER}</Link>.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <ScanButton label="Scan a document" onText={applyScan} />
          <button type="button" onClick={() => addDocument()} className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-md transition hover:brightness-105"><Plus size={16} />Add document</button>
        </div>
      </div>

      {/* Filter by status, with counts */}
      {!loading && rows.length > 0 && (
        <div role="tablist" aria-label="Filter documents" className="flex flex-wrap gap-1 self-start rounded-xl bg-surface p-1 shadow-inner">
          {FILTERS.map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${filter === f ? "bg-accent text-on-accent shadow-sm" : "text-gray-500 hover:text-fg"}`}>
              {f === "all" ? "All" : f}<span className={`rounded-full px-1.5 text-xs ${filter === f ? "bg-white/25" : f === "Expired" && count(f) ? "bg-red-100 text-red-800" : f === "Expiring soon" && count(f) ? "bg-amber-100 text-amber-900" : "bg-surface-muted"}`}>{count(f)}</span>
            </button>
          ))}
        </div>
      )}

      {message && <p role="status" className={`self-start rounded-xl px-4 py-2 text-sm font-medium ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.text}</p>}
      {unsaved > 0 && <p className="-mt-3 text-xs font-medium text-amber-800">{unsaved} {unsaved === 1 ? "card has" : "cards have"} unsaved changes. Press Save on each card.</p>}

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-card bg-surface" />)}</div>
      ) : loadError ? (
        <p className="rounded-card bg-surface p-8 text-sm text-danger shadow-sm">{loadError}</p>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-surface-muted bg-surface p-12 text-center">
          <ShieldCheck size={30} className="text-accent" />
          <p className="font-semibold">No documents yet</p>
          <p className="max-w-sm text-sm text-gray-500">Add your passport, visa, licence or any ID, or scan one with your camera. You&apos;ll see what&apos;s about to expire at a glance.</p>
          <button type="button" onClick={() => addDocument()} className="mt-1 flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent"><Plus size={16} />Add your first document</button>
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-card bg-surface p-8 text-center text-sm text-gray-500 shadow-sm">No documents are {filter === "Never expires" ? "without an expiry" : filter.toLowerCase()}.</p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-2 2xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {shown.map((row) => (
              <DocumentCard key={row.key} row={row} today={today} dirty={isDirty(row)} saving={savingKey === row.key} highlight={highlight === row.key} duplicate={isDuplicate(row)}
                onChange={(patch) => update(row.key, patch)} onSave={() => saveRow(row)} onDelete={() => deleteRow(row)}
                onAddProofs={(files) => addProofs(row, files)} onRemoveProof={(proof) => removeProof(row, proof)} onOpenProof={(index) => setViewer({ key: row.key, index })} />
            ))}
          </AnimatePresence>
        </div>
      )}

      <Link href={`/files?cat=PHOTO&folder=${encodeURIComponent(IDENTITY_FOLDER)}`} className="flex items-center gap-2 self-start text-sm font-medium text-accent hover:underline"><FolderOpen size={16} />Open the {IDENTITY_FOLDER} folder in Files</Link>

      <datalist id="identity-suggestions">{COMMON_TYPES.filter((t) => !presentTypes.has(t.toLowerCase())).map((t) => <option key={t} value={t} />)}</datalist>

      <FileViewer files={viewerRow?.proofs ?? []} index={viewerRow ? viewer!.index : null} onIndex={(index) => setViewer((v) => (v ? { ...v, index } : v))} onClose={() => setViewer(null)}
        onDelete={async (file) => {
          const res = await fetch(`/api/files/${file.id}`, { method: "DELETE" });
          if (res.ok && viewerRow) { setRows((current) => current.map((r) => (r.key === viewerRow.key ? { ...r, proofs: r.proofs.filter((p) => p.id !== file.id) } : r))); setViewer(null); setMessage({ ok: true, text: `${file.fileName} deleted.` }); }
        }}
        onDuplicate={async (file) => { const res = await fetch(`/api/files/${file.id}/duplicate`, { method: "POST" }); setMessage(res.ok ? { ok: true, text: `Copy saved in Files › ${IDENTITY_FOLDER}.` } : { ok: false, text: "Couldn't duplicate it." }); }}
        onToggleHidden={async (file) => {
          const res = await fetch(`/api/files/${file.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hidden: !file.hidden }) });
          if (res.ok && viewerRow) setRows((current) => current.map((r) => (r.key === viewerRow.key ? { ...r, proofs: r.proofs.map((p) => (p.id === file.id ? { ...p, hidden: !p.hidden } : p)) } : r)));
        }} />
    </motion.div>
  );
}
