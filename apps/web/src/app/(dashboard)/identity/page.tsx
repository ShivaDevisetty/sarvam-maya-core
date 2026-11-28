"use client";

import { recordsHref } from "@/lib/moduleFolders";
import { uploadFiles } from "@/lib/uploadClient";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, FolderOpen, Plane, Search, Wallet } from "@/components/icons/lucide";
import { IDENTITY_FOLDER, type ExpiryKind } from "@/lib/identityTypes";
import { categoryOf, findingFor, needsAttention, RENEWING, WALLET_RANK, walletStatus } from "@/lib/identityFindings";
import { FileViewer } from "@/components/files/FilePreview";
import { IdCard, IdDetail, IdForm } from "@/components/identity/wallet";
import { type Doc, type DocFields, type Proof } from "@/components/identity/types";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPills } from "@/components/ui/FilterPills";
import { Sheet } from "@/components/ui/Sheet";
import { Fab } from "@/components/ui/Fab";

// My IDs as a wallet (Cashflow's shape): tabs, a search, and the documents stacked like cards in a wallet, most urgent on
// top. Tapping one brings it to the front; its details sit beside the stack on laptops and open as a sheet on phones.
// Statuses come from the dates (lib/identityFindings.ts); proofs (photos and PDFs) live in Files › Records › My IDs.

type SavedRecord = { id: string; identityType: string; idNumber: string | null; issueDate: string | null; expiryDate: string | null; expiryKind: ExpiryKind; notes: string | null; reviewState: string | null; proofs: Proof[]; createdAt: string; updatedAt: string };
type Tab = "all" | "attention" | "travel" | "valid";
const COMMON_TYPES = ["Passport", "Visa", "Driver's License", "PAN Card", "Aadhar", "Green Card", "Social Security", "Health Insurance", "Birth Certificate", "Voter ID"];
const day = (v: string | null) => (v ? v.slice(0, 10) : "");
const toDoc = (r: SavedRecord): Doc => ({ key: r.id, id: r.id, identityType: r.identityType, idNumber: r.idNumber ?? "", issueDate: day(r.issueDate), expiryDate: day(r.expiryDate), expiryKind: r.expiryKind, notes: r.notes ?? "", reviewState: r.reviewState, proofs: r.proofs ?? [], createdAt: r.createdAt, updatedAt: r.updatedAt });
const blankDoc = (): Doc => ({ key: "new", id: null, identityType: "", idNumber: "", issueDate: "", expiryDate: "", expiryKind: "date", notes: "", reviewState: null, proofs: [], createdAt: null, updatedAt: null });
// The old status column is still kept up to date (other code may read it); the page itself uses walletStatus.
const storedStatus = (f: DocFields, today: string) => { const sev = findingFor(f, today).severity; return sev === "Info" ? "Never expires" : sev === "High" ? "Expired" : sev === "Low" ? null : "Active"; };

// Laptop width with room for the stack and the details side by side (Tailwind's lg).
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return wide;
}

export default function IdentityPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [today, setToday] = useState("");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [picked, setPicked] = useState<string | null>(null); // the card at the front
  const [sheetOpen, setSheetOpen] = useState(false); // phones: the picked card's details
  const [editing, setEditing] = useState<Doc | null>(null); // the add/edit form
  const [viewer, setViewer] = useState<{ key: string; index: number } | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const wide = useWide();

  const load = useCallback(async () => {
    // Local calendar date, set after mount so server and browser markup agree.
    const now = new Date();
    setToday(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
    const res = await fetch("/api/identity");
    if (res.ok) { const data: { records: SavedRecord[] } = await res.json(); setDocs(data.records.map(toDoc)); setLoadError(""); }
    else setLoadError("Could not load your documents.");
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);

  // Most urgent first (WALLET_RANK), then the soonest expiry, then the name.
  const sorted = useMemo(() => docs.map((d) => ({ doc: d, f: findingFor(d, today), status: walletStatus(d, today) }))
    .sort((a, b) => WALLET_RANK[a.status] - WALLET_RANK[b.status] || (a.f.daysLeft ?? 1e9) - (b.f.daysLeft ?? 1e9) || a.doc.identityType.localeCompare(b.doc.identityType)), [docs, today]);
  const inTab = (r: (typeof sorted)[number], t: Tab) =>
    t === "attention" ? needsAttention(r.status) : t === "travel" ? categoryOf(r.doc.identityType) === "Travel" : t === "valid" ? !needsAttention(r.status) : true;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = sorted.filter((r) => inTab(r, tab) && words.every((w) => [r.doc.identityType, categoryOf(r.doc.identityType), r.doc.notes, r.doc.idNumber.slice(-4)].join(" ").toLowerCase().includes(w)));
  const front = shown.find((r) => r.doc.key === picked) ?? shown[0];
  const count = (t: Tab) => sorted.filter((r) => inTab(r, t)).length;

  const nameTaken = (name: string, id: string | null) => docs.some((d) => d.id !== id && d.identityType.trim().toLowerCase() === name.trim().toLowerCase());
  const replaceDoc = (saved: SavedRecord) => { const next = toDoc(saved); setDocs((cur) => (cur.some((d) => d.id === next.id) ? cur.map((d) => (d.id === next.id ? next : d)) : [...cur, next])); return next; };

  async function saveDoc(doc: Doc, fields: DocFields): Promise<string | null> {
    const body = { identityType: fields.identityType, idNumber: fields.idNumber || null, issueDate: fields.issueDate || null, expiryDate: fields.expiryKind === "date" ? fields.expiryDate || null : null, expiryKind: fields.expiryKind, notes: fields.notes || null, status: storedStatus(fields, today) };
    const res = doc.id
      ? await fetch("/api/identity", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: doc.id, ...body }) })
      : await fetch("/api/identity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify([{ ...body, sortOrder: docs.length }]) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.error ?? "Couldn't save it.";
    const saved: SavedRecord | undefined = doc.id ? data : (data.records as SavedRecord[]).find((r) => r.identityType.toLowerCase() === fields.identityType.toLowerCase());
    if (!saved) return "Couldn't save it.";
    const next = replaceDoc(saved);
    setEditing(null);
    setPicked(next.key);
    setToast({ ok: true, text: `${next.identityType} saved.` });
    return null;
  }

  // Mark renewing: the one state you set; the rest follows from the dates.
  async function toggleRenewing(doc: Doc) {
    const state = doc.reviewState === RENEWING ? null : RENEWING;
    const res = await fetch("/api/identity", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: doc.id, reviewState: state }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setToast({ ok: false, text: data.error ?? "Couldn't change it." }); return; }
    replaceDoc(data);
    setToast({ ok: true, text: state ? `${doc.identityType}: marked as renewing.` : `${doc.identityType}: no longer renewing.` });
  }

  async function deleteDoc(doc: Doc) {
    if (!doc.id) return;
    if (!window.confirm(`Delete ${doc.identityType}?${doc.proofs.length ? ` Its photos stay in Files › Records › ${IDENTITY_FOLDER}.` : ""}`)) return;
    const res = await fetch(`/api/identity?id=${encodeURIComponent(doc.id)}`, { method: "DELETE" });
    if (!res.ok) { setToast({ ok: false, text: "Couldn't delete it." }); return; }
    setDocs((cur) => cur.filter((d) => d.id !== doc.id));
    setPicked(null);
    setSheetOpen(false);
    setToast({ ok: true, text: `Deleted ${doc.identityType}.` });
  }

  async function addProofs(doc: Doc, files: File[]) {
    // Into Files › Records › My IDs first, then linked to this document.
    const up = await uploadFiles(files, { folder: IDENTITY_FOLDER, shelf: "DOCUMENT" });
    if (!up.ok) { setToast({ ok: false, text: up.error }); return; }
    const res = await fetch(`/api/identity/${doc.id}/proofs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileIds: up.files.map((f) => f.id) }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) { setToast({ ok: false, text: data?.error ?? "Couldn't add the file." }); return; }
    setDocs((cur) => cur.map((d) => (d.id === doc.id ? { ...d, proofs: [...(data as Proof[]), ...d.proofs] } : d)));
    setToast({ ok: true, text: `Added ${files.length === 1 ? "1 photo" : `${files.length} photos`} to ${doc.identityType}, saved in Files › Records › ${IDENTITY_FOLDER}.` });
  }

  async function removeProof(doc: Doc, proof: Proof) {
    const res = await fetch(`/api/identity/${doc.id}/proofs?fileId=${proof.id}`, { method: "DELETE" });
    if (!res.ok) return;
    setDocs((cur) => cur.map((d) => (d.id === doc.id ? { ...d, proofs: d.proofs.filter((p) => p.id !== proof.id) } : d)));
    setToast({ ok: true, text: `Removed from ${doc.identityType}. The file is still in Files › Records › ${IDENTITY_FOLDER}.` });
  }

  const viewerDoc = viewer ? docs.find((d) => d.key === viewer.key) : null;
  const presentTypes = new Set(docs.map((d) => d.identityType.trim().toLowerCase()));
  const detail = (doc: Doc, inSheet: boolean) => (
    <IdDetail doc={doc} today={today} inSheet={inSheet} onToggleRenewing={() => toggleRenewing(doc)} onEdit={() => { setSheetOpen(false); setEditing(doc); }}
      onDelete={() => deleteDoc(doc)} onAddProofs={(files) => addProofs(doc, files)} onRemoveProof={(p) => removeProof(doc, p)} onOpenProof={(index) => { setSheetOpen(false); setViewer({ key: doc.key, index }); }} />
  );

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader title="My IDs" subtitle="Passports, licences and other IDs, most urgent first."
        actions={
          <div className="flex items-center gap-2 max-md:hidden">
            <Link href={recordsHref(IDENTITY_FOLDER)} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-[13px] font-bold"><FolderOpen size={15} /> Open in Files</Link>
            <button type="button" onClick={() => setEditing(blankDoc())} className="inline-flex h-10 items-center rounded-xl bg-fg px-4 text-[13px] font-bold text-[var(--bg)]">Add document</button>
          </div>
        } />

      <div className="flex flex-col gap-5 p-5 sm:p-8">
        <FilterPills<Tab> value={tab} onChange={(t) => { setTab(t); setPicked(null); }} wrap options={[
          { value: "all", label: "Wallet", icon: <Wallet size={14} /> },
          { value: "attention", label: `Needs attention · ${count("attention")}`, icon: <AlertTriangle size={14} /> },
          { value: "travel", label: `Travel · ${count("travel")}`, icon: <Plane size={14} /> },
          { value: "valid", label: `Valid · ${count("valid")}`, icon: <Check size={14} /> },
        ]} />

        <label className="flex h-11 items-center gap-2 rounded-card bg-surface px-3 text-sm shadow-card">
          <Search size={15} className="text-muted" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search documents, notes, the last 4 digits…" aria-label="Search documents" className="min-w-0 flex-1 bg-transparent outline-none" />
        </label>

        {loading || !today ? (
          <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Checking your documents…</p>
        ) : loadError ? (
          <p role="alert" className="rounded-card bg-surface p-10 text-center text-sm text-expense shadow-card">{loadError}</p>
        ) : !docs.length ? (
          <div className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">
            No documents yet. Add your passport, visa, licence or any ID. <button type="button" onClick={() => setEditing(blankDoc())} className="font-bold text-accent">Add a document</button>
          </div>
        ) : !front ? (
          <p className="rounded-card bg-surface p-10 text-center text-sm text-muted shadow-card">Nothing matches. {q && <button type="button" onClick={() => setQ("")} className="font-bold text-accent">Clear the search</button>}</p>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
            {/* The stack: the picked card on top, the rest showing their top edge */}
            <div className="flex flex-col">
              <IdCard doc={front.doc} today={today} front onPick={() => { if (!wide) setSheetOpen(true); }} />
              <div className="mt-3 flex flex-col">
                {shown.filter((r) => r.doc.key !== front.doc.key).map((r, i) => (
                  <div key={r.doc.key} className={i ? "-mt-[138px]" : ""}>
                    <IdCard doc={r.doc} today={today} front={false} onPick={() => { setPicked(r.doc.key); if (!wide) setSheetOpen(true); }} />
                  </div>
                ))}
              </div>
            </div>
            {wide && <div>{detail(front.doc, false)}</div>}
          </div>
        )}

        {!wide && sheetOpen && front && <Sheet label={front.doc.identityType} onClose={() => setSheetOpen(false)}>{detail(front.doc, true)}</Sheet>}

        {editing && (
          <IdForm doc={editing} nameTaken={nameTaken} onSave={(fields) => saveDoc(editing, fields)} onClose={() => setEditing(null)}
            suggestions={COMMON_TYPES.filter((t) => !presentTypes.has(t.toLowerCase()))} />
        )}

        {toast && <div role="status" className={`fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full liquid-glass px-5 py-2.5 text-sm font-semibold shadow-lg ${toast.ok ? "" : "text-expense"}`}>{toast.text}</div>}

        <FileViewer files={viewerDoc?.proofs ?? []} index={viewerDoc ? viewer!.index : null} onIndex={(index) => setViewer((v) => (v ? { ...v, index } : v))} onClose={() => setViewer(null)}
          onDelete={async (file) => {
            const res = await fetch(`/api/files/${file.id}`, { method: "DELETE" });
            if (res.ok && viewerDoc) { setDocs((cur) => cur.map((d) => (d.key === viewerDoc.key ? { ...d, proofs: d.proofs.filter((p) => p.id !== file.id) } : d))); setViewer(null); setToast({ ok: true, text: `${file.fileName} moved to the Trash.` }); }
          }}
          onDuplicate={async (file) => { const res = await fetch(`/api/files/${file.id}/duplicate`, { method: "POST" }); setToast(res.ok ? { ok: true, text: `Copy saved in Files › Records › ${IDENTITY_FOLDER}.` } : { ok: false, text: "Couldn't duplicate it." }); }}
          onToggleHidden={async (file) => {
            const res = await fetch(`/api/files/${file.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hidden: !file.hidden }) });
            if (res.ok && viewerDoc) setDocs((cur) => cur.map((d) => (d.key === viewerDoc.key ? { ...d, proofs: d.proofs.map((p) => (p.id === file.id ? { ...p, hidden: !p.hidden } : p)) } : d)));
          }} />
      </div>
      <Fab label="Add document" tone="inverse" phoneOnly onClick={() => setEditing(blankDoc())} />
    </div>
  );
}
