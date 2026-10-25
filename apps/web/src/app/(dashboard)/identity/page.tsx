"use client";

import { recordsHref } from "@/lib/moduleFolders";
import { uploadFiles } from "@/lib/uploadClient";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, FolderOpen, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { IDENTITY_FOLDER, type ExpiryKind } from "@/lib/identityTypes";
import { findingFor, REVIEW_STATES, SEVERITIES, severityRank, stateOf, type Severity } from "@/lib/identityFindings";
import { FileViewer } from "@/components/files/FilePreview";
import { DocTypeIcon } from "@/components/identity/DocTypeIcon";
import { ModuleIcon } from "@/components/icons/ModuleIcon";
import { DocumentBlade } from "@/components/identity/DocumentBlade";
import { Checks, ColumnFilter, Radios } from "@/components/identity/ColumnFilter";
import { fmtDate, masked, SEV_VAR, type Doc, type DocFields, type Proof } from "@/components/identity/types";
import s from "@/components/identity/identity.module.css";

// My IDs: an Azure-portal style list of documents, each checked like a scan finding (High = expired,
// Medium = expiring within 90 days, Low = no expiry date, Info = never expires, Passed = valid). Opening one shows its
// blade (DocumentBlade). Proofs (photos and PDFs) live in Files › Documents › My IDs.

type SavedRecord = { id: string; identityType: string; idNumber: string | null; issueDate: string | null; expiryDate: string | null; expiryKind: ExpiryKind; notes: string | null; reviewState: string | null; proofs: Proof[]; createdAt: string; updatedAt: string };
const COMMON_TYPES = ["Passport", "Visa", "Driver's License", "PAN Card", "Aadhar", "Green Card", "Social Security", "Health Insurance", "Birth Certificate", "Voter ID"];
const SEV_LABEL: Record<Severity, string> = { High: "High · expired", Medium: "Medium · within 90 days", Low: "Low · no expiry date", Info: "Info · never expires", Passed: "Passed · valid" };
const day = (v: string | null) => (v ? v.slice(0, 10) : "");
const toDoc = (r: SavedRecord): Doc => ({ key: r.id, id: r.id, identityType: r.identityType, idNumber: r.idNumber ?? "", issueDate: day(r.issueDate), expiryDate: day(r.expiryDate), expiryKind: r.expiryKind, notes: r.notes ?? "", reviewState: r.reviewState, proofs: r.proofs ?? [], createdAt: r.createdAt, updatedAt: r.updatedAt });
const blankDoc = (): Doc => ({ key: "new", id: null, identityType: "", idNumber: "", issueDate: "", expiryDate: "", expiryKind: "date", notes: "", reviewState: null, proofs: [], createdAt: null, updatedAt: null });
// The old status column is still kept up to date (other code may read it); the page itself uses findingFor.
// Column filters (the funnel in each header). Severity and State are shared with the tiles and the pills.
type ColFilters = { sevs: Severity[]; name: string; finding: string; states: string[]; number: "" | "has" | "none"; last4: string; expires: "" | "expired" | "30" | "90" | "later" | "nodate" | "never"; proofs: "" | "has" | "none" };
const NO_FILTERS: ColFilters = { sevs: [], name: "", finding: "", states: [], number: "", last4: "", expires: "", proofs: "" };
const has = (text: string, part: string) => !part.trim() || text.toLowerCase().includes(part.trim().toLowerCase());
const expiresOk = (doc: Doc, daysLeft: number | null, opt: ColFilters["expires"]) =>
  !opt || (opt === "never" ? doc.expiryKind !== "date" : opt === "nodate" ? doc.expiryKind === "date" && !doc.expiryDate
    : daysLeft !== null && (opt === "expired" ? daysLeft < 0 : opt === "later" ? daysLeft > 90 : daysLeft >= 0 && daysLeft <= Number(opt)));
const storedStatus = (f: DocFields, today: string) => { const sev = findingFor(f, today).severity; return sev === "Info" ? "Never expires" : sev === "High" ? "Expired" : sev === "Low" ? null : "Active"; };

export default function IdentityPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [today, setToday] = useState("");
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [q, setQ] = useState("");
  const [cf, setCf] = useState<ColFilters>(NO_FILTERS);
  const setF = (patch: Partial<ColFilters>) => setCf((cur) => ({ ...cur, ...patch }));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<{ key: string; editing: boolean } | null>(null);
  const [draft, setDraft] = useState<Doc | null>(null); // a new document being added
  const [viewer, setViewer] = useState<{ key: string; index: number } | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    // Local calendar date, set after mount so server and browser markup agree.
    const now = new Date();
    setToday(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
    const res = await fetch("/api/identity");
    if (res.ok) { const data: { records: SavedRecord[] } = await res.json(); setDocs(data.records.map(toDoc)); setLoadError(""); setCheckedAt(now); }
    else setLoadError("Could not load your documents.");
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);

  const rows = useMemo(() => docs.map((d) => { const f = findingFor(d, today); return { doc: d, f, state: stateOf(d.reviewState, f.severity) }; })
    .sort((a, b) => severityRank(a.f.severity) - severityRank(b.f.severity) || (a.f.daysLeft ?? 1e9) - (b.f.daysLeft ?? 1e9) || a.doc.identityType.localeCompare(b.doc.identityType)), [docs, today]);
  const counts = useMemo(() => Object.fromEntries(SEVERITIES.map((sev) => [sev, rows.filter((r) => r.f.severity === sev).length])) as Record<Severity, number>, [rows]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = JSON.stringify(cf) !== JSON.stringify(NO_FILTERS);
  const stateCounts = Object.fromEntries(REVIEW_STATES.map((st) => [st, rows.filter((r) => r.state === st).length]));
  const shown = rows.filter((r) => (!cf.sevs.length || cf.sevs.includes(r.f.severity)) && (!cf.states.length || cf.states.includes(r.state))
    && words.every((w) => [r.doc.identityType, r.f.finding, r.state, r.doc.notes, r.doc.idNumber.slice(-4)].join(" ").toLowerCase().includes(w))
    && has(r.doc.identityType, cf.name) && has(r.f.finding, cf.finding)
    && (!cf.number || (cf.number === "has" ? !!r.doc.idNumber : !r.doc.idNumber)) && has(r.doc.idNumber.slice(-4), cf.last4) // only the last 4 are shown, so only they are searchable
    && expiresOk(r.doc, r.f.daysLeft, cf.expires) && (!cf.proofs || (cf.proofs === "has" ? r.doc.proofs.length > 0 : !r.doc.proofs.length)));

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
    if (!doc.id) { setDraft(null); setOpen({ key: next.key, editing: false }); }
    setToast({ ok: true, text: `${next.identityType} saved.` });
    return null;
  }

  async function setState(doc: Doc, state: string | null) {
    const res = await fetch("/api/identity", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: doc.id, reviewState: state }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setToast({ ok: false, text: data.error ?? "Couldn't change the state." }); return; }
    replaceDoc(data);
    setToast({ ok: true, text: `${doc.identityType}: state set to ${state ?? "automatic"}.` });
  }

  async function deleteDocs(list: Doc[]) {
    const saved = list.filter((d) => d.id);
    const photos = saved.reduce((n, d) => n + d.proofs.length, 0);
    if (!window.confirm(`Delete ${saved.length === 1 ? saved[0].identityType : `${saved.length} documents`}?${photos ? ` Their proof files stay in Files › Records › ${IDENTITY_FOLDER}.` : ""}`)) return;
    for (const d of saved) await fetch(`/api/identity?id=${encodeURIComponent(d.id!)}`, { method: "DELETE" });
    setDocs((cur) => cur.filter((d) => !saved.some((x) => x.id === d.id)));
    setSelected(new Set());
    setOpen(null);
    setToast({ ok: true, text: `Deleted ${saved.length === 1 ? saved[0].identityType : `${saved.length} documents`}.` });
  }

  async function addProofs(doc: Doc, files: File[]) {
    // Into Files › Records › My IDs first, then linked to this document.
    const up = await uploadFiles(files, { folder: IDENTITY_FOLDER, shelf: "DOCUMENT" });
    if (!up.ok) { setToast({ ok: false, text: up.error }); return; }
    const res = await fetch(`/api/identity/${doc.id}/proofs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileIds: up.files.map((f) => f.id) }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) { setToast({ ok: false, text: data?.error ?? "Couldn't add the file." }); return; }
    setDocs((cur) => cur.map((d) => (d.id === doc.id ? { ...d, proofs: [...(data as Proof[]), ...d.proofs] } : d)));
    setToast({ ok: true, text: `Added ${files.length === 1 ? "1 proof" : `${files.length} proofs`} to ${doc.identityType}, saved in Files › Records › ${IDENTITY_FOLDER}.` });
  }

  async function removeProof(doc: Doc, proof: Proof) {
    const res = await fetch(`/api/identity/${doc.id}/proofs?fileId=${proof.id}`, { method: "DELETE" });
    if (!res.ok) return;
    setDocs((cur) => cur.map((d) => (d.id === doc.id ? { ...d, proofs: d.proofs.filter((p) => p.id !== proof.id) } : d)));
    setToast({ ok: true, text: `Removed from ${doc.identityType}. The file is still in Files › Records › ${IDENTITY_FOLDER}.` });
  }

  function exportCsv() {
    const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const lines = [["Document", "Number", "Severity", "Finding", "State", "Issued", "Expires", "Notes"], ...rows.map(({ doc, f, state }) => [doc.identityType, doc.idNumber, f.severity, f.finding, state, doc.issueDate, doc.expiryKind === "date" ? doc.expiryDate : "Never", doc.notes])];
    const url = URL.createObjectURL(new Blob([lines.map((l) => l.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `identity-documents-${today}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const openDoc = open ? (open.key === "new" ? draft : docs.find((d) => d.key === open.key)) ?? null : null;
  const viewerDoc = viewer ? docs.find((d) => d.key === viewer.key) : null;
  const allChecked = shown.length > 0 && shown.every((r) => selected.has(r.doc.key));
  const presentTypes = new Set(docs.map((d) => d.identityType.trim().toLowerCase()));

  return (
    <div className={`${s.root} px-5 pb-10 pt-4 sm:px-8`}>
      <div className={s.crumb}><Link href="/dashboard" className="hit">Home</Link> › My IDs</div>
      <div className="mt-2 flex items-center gap-3">
        <ModuleIcon name="identity" size={40} />
        <div>
          <h1 className="text-2xl font-semibold">My IDs</h1>
          <p className={`text-[13px] ${s.muted}`} suppressHydrationWarning>Document check{checkedAt ? ` · checked ${checkedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}</p>
        </div>
      </div>

      <div className={`${s.cmd} mt-3`}>
        <button type="button" className={s.cmdBtn} onClick={() => { setDraft(blankDoc()); setOpen({ key: "new", editing: true }); }}><Plus size={16} />Add document</button>
        <button type="button" className={s.cmdBtn} onClick={() => { setLoading(true); load(); }}><RefreshCw size={16} />Refresh</button>
        <button type="button" className={s.cmdBtn} onClick={exportCsv} disabled={!docs.length}><Download size={16} />Export to CSV</button>
        <Link href={recordsHref(IDENTITY_FOLDER)} className={s.cmdBtn}><FolderOpen size={16} />Open in Files</Link>
        <button type="button" className={`${s.cmdBtn} ${s.danger}`} disabled={!selected.size} onClick={() => deleteDocs(docs.filter((d) => selected.has(d.key)))}><Trash2 size={16} />Delete{selected.size ? ` (${selected.size})` : ""}</button>
      </div>

      {loading || !today ? <p className={`py-10 ${s.muted}`}>Checking your documents…</p> : loadError ? <p className="py-10" style={{ color: "var(--sev-high)" }}>{loadError}</p> : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {SEVERITIES.map((sev) => (
              <button key={sev} type="button" aria-pressed={cf.sevs.includes(sev)} onClick={() => setF({ sevs: cf.sevs.length === 1 && cf.sevs[0] === sev ? [] : [sev] })} className={`${s.tile} ${cf.sevs.includes(sev) ? s.tileOn : ""}`} style={{ borderLeftColor: SEV_VAR[sev] }}>
                <b style={{ color: SEV_VAR[sev] }}>{counts[sev]}</b><span>{SEV_LABEL[sev]}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="relative flex items-center">
              <Search size={14} className={`absolute left-2 ${s.muted}`} aria-hidden />
              <input className={`${s.input} w-[240px]`} style={{ paddingLeft: 28 }} type="search" placeholder="Filter for any field…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter documents" />
            </label>
            <span className={s.pill}>Severity ==<select aria-label="Severity" value={cf.sevs.length > 1 ? "multi" : cf.sevs[0] ?? ""} onChange={(e) => setF({ sevs: e.target.value ? [e.target.value as Severity] : [] })}><option value="">All</option>{SEVERITIES.map((v) => <option key={v}>{v}</option>)}{cf.sevs.length > 1 && <option value="multi" disabled>{cf.sevs.length} selected</option>}</select></span>
            <span className={s.pill}>State ==<select aria-label="State" value={cf.states.length > 1 ? "multi" : cf.states[0] ?? ""} onChange={(e) => setF({ states: e.target.value ? [e.target.value] : [] })}><option value="">All</option>{REVIEW_STATES.map((v) => <option key={v}>{v}</option>)}{cf.states.length > 1 && <option value="multi" disabled>{cf.states.length} selected</option>}</select></span>
            {(q || filtered) && <button type="button" className={s.link} onClick={() => { setQ(""); setCf(NO_FILTERS); }}>Clear filters</button>}
          </div>
          <p className={`mt-2 text-[13px] ${s.muted}`}>Showing {shown.length} of {rows.length} {rows.length === 1 ? "document" : "documents"} · most urgent first</p>

          {!docs.length ? (
            <div className="mt-6 flex flex-col items-start gap-3">
              <p>No documents yet. Add your passport, visa, licence or any ID.</p>
              <button type="button" className={s.btn} onClick={() => { setDraft(blankDoc()); setOpen({ key: "new", editing: true }); }}><Plus size={15} />Add your first document</button>
            </div>
          ) : (
            <div className={`${s.card} mt-2 overflow-x-auto`}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th className="w-8"><input type="checkbox" aria-label="Select all" checked={allChecked} onChange={(e) => setSelected(e.target.checked ? new Set(shown.map((r) => r.doc.key)) : new Set())} /></th>
                    <th className="whitespace-nowrap">Severity
                      <ColumnFilter label="Severity" active={cf.sevs.length > 0} onClear={() => setF({ sevs: [] })}>
                        <Checks values={cf.sevs} onChange={(sevs) => setF({ sevs })} options={SEVERITIES.map((v) => [v, SEV_LABEL[v]])} counts={counts} />
                      </ColumnFilter>
                    </th>
                    <th className="whitespace-nowrap">Name
                      <ColumnFilter label="Name" active={!!cf.name.trim()} onClear={() => setF({ name: "" })}>
                        <input className={s.input} type="search" placeholder="Contains, e.g. passport" value={cf.name} onChange={(e) => setF({ name: e.target.value })} aria-label="Name contains" />
                      </ColumnFilter>
                    </th>
                    <th className="whitespace-nowrap">Finding
                      <ColumnFilter label="Finding" active={!!cf.finding.trim()} onClear={() => setF({ finding: "" })}>
                        <input className={s.input} type="search" placeholder="Contains, e.g. expires in" value={cf.finding} onChange={(e) => setF({ finding: e.target.value })} aria-label="Finding contains" />
                      </ColumnFilter>
                    </th>
                    <th className="max-md:hidden whitespace-nowrap">State
                      <ColumnFilter label="State" active={cf.states.length > 0} onClear={() => setF({ states: [] })}>
                        <Checks values={cf.states} onChange={(states) => setF({ states })} options={REVIEW_STATES.map((v) => [v, v])} counts={stateCounts} />
                      </ColumnFilter>
                    </th>
                    <th className="max-lg:hidden whitespace-nowrap">Number
                      <ColumnFilter label="Number" active={!!cf.number || !!cf.last4.trim()} onClear={() => setF({ number: "", last4: "" })}>
                        <Radios name="f-number" value={cf.number} onChange={(number) => setF({ number })} options={[["", "Any"], ["has", "Has a number"], ["none", "No number"]]} />
                        <input className={`${s.input} ${s.mono}`} type="search" maxLength={4} placeholder="Last 4 characters" value={cf.last4} onChange={(e) => setF({ last4: e.target.value })} aria-label="Number ends with" />
                      </ColumnFilter>
                    </th>
                    <th className="max-sm:hidden whitespace-nowrap">Expires
                      <ColumnFilter label="Expires" active={!!cf.expires} onClear={() => setF({ expires: "" })}>
                        <Radios name="f-expires" value={cf.expires} onChange={(expires) => setF({ expires })} options={[["", "Any"], ["expired", "Already expired"], ["30", "Within 30 days"], ["90", "Within 90 days"], ["later", "More than 90 days away"], ["nodate", "No expiry date recorded"], ["never", "Never expires"]]} />
                      </ColumnFilter>
                    </th>
                    <th className="max-lg:hidden whitespace-nowrap">Proofs
                      <ColumnFilter label="Proofs" active={!!cf.proofs} onClear={() => setF({ proofs: "" })}>
                        <Radios name="f-proofs" value={cf.proofs} onChange={(proofs) => setF({ proofs })} options={[["", "Any"], ["has", "Has proofs"], ["none", "No proofs yet"]]} />
                      </ColumnFilter>
                    </th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ doc, f, state }) => (
                    <tr key={doc.key} className={`${s.hoverHost} ${selected.has(doc.key) || open?.key === doc.key ? s.sel : ""}`}>
                      <td><input type="checkbox" aria-label={`Select ${doc.identityType}`} checked={selected.has(doc.key)} onChange={(e) => setSelected((cur) => { const n = new Set(cur); if (e.target.checked) n.add(doc.key); else n.delete(doc.key); return n; })} /></td>
                      <td><span className={s.badge} style={{ background: SEV_VAR[f.severity] }}>{f.severity.toUpperCase()}</span></td>
                      <td><button type="button" className={`${s.link} flex items-center gap-2.5 text-left`} onClick={() => setOpen({ key: doc.key, editing: false })}><DocTypeIcon type={doc.identityType} size={28} /><span className="font-semibold">{doc.identityType}</span></button></td>
                      <td>{f.finding}</td>
                      <td className="max-md:hidden"><span className={s.state}>{state}</span></td>
                      <td className={`${s.mono} max-lg:hidden`}>{masked(doc.idNumber)}</td>
                      <td className="max-sm:hidden whitespace-nowrap">{doc.expiryKind === "date" ? fmtDate(doc.expiryDate) : "—"}</td>
                      <td className="max-lg:hidden">{doc.proofs.length}</td>
                      <td className="text-right"><button type="button" className={`${s.cmdBtn} !h-7`} aria-label={`Edit ${doc.identityType}`} onClick={() => setOpen({ key: doc.key, editing: true })}><Pencil size={14} /><span className="max-sm:hidden">Edit</span></button></td>
                    </tr>
                  ))}
                  {!shown.length && <tr><td colSpan={9} className={`py-6 text-center ${s.muted}`}>No documents match these filters.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <datalist id="identity-suggestions">{COMMON_TYPES.filter((t) => !presentTypes.has(t.toLowerCase())).map((t) => <option key={t} value={t} />)}</datalist>

      {openDoc && (
        <DocumentBlade key={openDoc.key} doc={openDoc} today={today} startEditing={!!open?.editing} nameTaken={nameTaken}
          onSave={(fields) => saveDoc(openDoc, fields)} onSetState={(st) => setState(openDoc, st)}
          onDelete={() => (openDoc.id ? deleteDocs([openDoc]) : (setDraft(null), setOpen(null)))}
          onAddProofs={(files) => addProofs(openDoc, files)} onRemoveProof={(p) => removeProof(openDoc, p)} onOpenProof={(index) => setViewer({ key: openDoc.key, index })}
          onClose={() => { setOpen(null); setDraft(null); }} />
      )}

      {toast && <div role="status" className={`${s.toast} liquid-glass`} style={{ color: toast.ok ? "var(--az-tx)" : "var(--sev-high)" }}>{toast.text}</div>}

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
  );
}
