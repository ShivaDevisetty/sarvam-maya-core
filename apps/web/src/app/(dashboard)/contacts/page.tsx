"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Loader2, Pencil, Pin, Plus, RefreshCw, Search, Trash2, Upload } from "@/components/icons/lucide";
import { contactDate, daysSince, nextOccurrence, RELATIONSHIPS, when } from "@/lib/contactSections";
import { Avatar, ContactBlade, relLabel, STALE_DAYS, type Contact, type ContactFields } from "@/components/contacts/ContactBlade";
import { Checks, ColumnFilter, Radios } from "@/components/identity/ColumnFilter";
import s from "@/components/identity/identity.module.css";
import { PageHeader } from "@/components/ui/PageHeader";
import { Fab } from "@/components/ui/Fab";
import { LookBadge } from "@/components/ui/LookBadge";
import { dateLocale } from "@/lib/displayState";

// Contacts in the My IDs (Azure) frame: tiles that filter, a table, and a blade per contact. iPhone and
// Android address books come in and go out as .vcf files (api/contacts/vcf).

type Saved = { id: string; name: string; relationship: string; phone: string | null; email: string | null; birthday: string | null; anniversary: string | null; company: string | null; city: string | null; lastContacted: string | null; notes: string | null; createdAt: string; lastUpdated: string | null; pinned?: boolean };
type View = "all" | "birthdays" | "anniversaries" | "quiet" | "unreachable";
const day = (v: string | null) => (v ? v.slice(0, 10) : "");
const toContact = (r: Saved): Contact => ({ id: r.id, name: r.name, relationship: r.relationship, phone: r.phone ?? "", email: r.email ?? "", birthday: day(r.birthday), anniversary: day(r.anniversary), company: r.company ?? "", city: r.city ?? "", lastContacted: day(r.lastContacted), notes: r.notes ?? "", createdAt: r.createdAt, lastUpdated: r.lastUpdated, pinned: r.pinned === true });
const blank = (): Contact => ({ id: null, name: "", relationship: "friend", phone: "", email: "", birthday: "", anniversary: "", company: "", city: "", lastContacted: "", notes: "", createdAt: null, lastUpdated: null });
const todayYmd = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`; };
const TILES: { key: View; label: string; color: string }[] = [
  { key: "all", label: "All contacts", color: "var(--az-blue)" },
  { key: "birthdays", label: "Birthdays · next 30 days", color: "var(--sev-med)" },
  { key: "anniversaries", label: "Anniversaries · next 30 days", color: "var(--sev-info)" },
  { key: "quiet", label: `Not in touch · ${STALE_DAYS}+ days`, color: "var(--sev-low)" },
  { key: "unreachable", label: "No phone or email", color: "var(--sev-high)" },
];

// Column filters (the funnel in each header). "" means no filter on that column.
type Presence = "" | "has" | "none";
type ColFilters = { name: string; rels: string[]; phone: Presence; phoneText: string; email: Presence; emailText: string; birthday: "" | "7" | "30" | "month" | "has" | "none"; last: "" | "30" | "90" | "over" | "never" };
const NO_FILTERS: ColFilters = { name: "", rels: [], phone: "", phoneText: "", email: "", emailText: "", birthday: "", last: "" };
const digitsOf = (v: string) => v.replace(/\D/g, "");
const contains = (value: string, text: string, phone = false) => {
  const t = text.trim().toLowerCase();
  return !t || value.toLowerCase().includes(t) || (phone && digitsOf(t).length >= 3 && digitsOf(value).includes(digitsOf(t))); // "98450 12345" finds "+91 98450-12345"
};
const present = (value: string, p: Presence) => !p || (p === "has" ? !!value : !value);
type Next = ReturnType<typeof nextOccurrence>;
const birthdayOk = (b: Next, f: ColFilters["birthday"]) => {
  if (!f) return true;
  if (f === "none") return !b;
  if (!b) return false;
  const now = new Date();
  return f === "has" || (f === "month" ? b.date.getMonth() === now.getMonth() && b.date.getFullYear() === now.getFullYear() : b.days <= Number(f));
};
const lastOk = (quiet: number | null, f: ColFilters["last"]) => !f || (f === "never" ? quiet === null : quiet !== null && (f === "over" ? quiet > STALE_DAYS : quiet <= Number(f)));

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [ready, setReady] = useState(false); // dates are computed after mount so server and browser markup agree
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("all");
  const [cf, setCf] = useState<ColFilters>(NO_FILTERS);
  const setF = (patch: Partial<ColFilters>) => setCf((cur) => ({ ...cur, ...patch }));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<{ id: string | null; editing: boolean } | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [importing, setImporting] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/contacts");
    if (res.ok) { setContacts(((await res.json()) as Saved[]).map(toContact)); setLoadError(""); } else setLoadError("Could not load your contacts.");
    setLoading(false); setReady(true);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 8000); return () => clearTimeout(t); }, [toast]);

  const rows = useMemo(() => (ready ? contacts : []).map((c) => ({ c, b: nextOccurrence(c.birthday), a: nextOccurrence(c.anniversary), quiet: c.lastContacted ? daysSince(c.lastContacted) : null })), [contacts, ready]);
  const inView = (r: (typeof rows)[number], v: View) =>
    v === "birthdays" ? !!r.b && r.b.days <= 30 : v === "anniversaries" ? !!r.a && r.a.days <= 30 : v === "quiet" ? r.quiet !== null && r.quiet > STALE_DAYS : v === "unreachable" ? !r.c.phone && !r.c.email : true;
  const counts = Object.fromEntries(TILES.map((t) => [t.key, rows.filter((r) => inView(r, t.key)).length])) as Record<View, number>;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = JSON.stringify(cf) !== JSON.stringify(NO_FILTERS);
  const shown = rows.filter((r) => inView(r, view) && words.every((w) => [r.c.name, r.c.phone, r.c.email, r.c.company, r.c.city, r.c.notes, relLabel(r.c.relationship)].join(" ").toLowerCase().includes(w))
      && contains(r.c.name, cf.name) && (!cf.rels.length || cf.rels.includes(r.c.relationship))
      && present(r.c.phone, cf.phone) && contains(r.c.phone, cf.phoneText, true) && present(r.c.email, cf.email) && contains(r.c.email, cf.emailText)
      && birthdayOk(r.b, cf.birthday) && lastOk(r.quiet, cf.last))
    // The tile decides the order: soonest date first, longest silence first, otherwise by name.
    .sort((x, y) => view === "birthdays" ? x.b!.days - y.b!.days : view === "anniversaries" ? x.a!.days - y.a!.days : view === "quiet" ? y.quiet! - x.quiet! : x.c.name.localeCompare(y.c.name));

  const replace = (saved: Saved) => { const next = toContact(saved); setContacts((cur) => (cur.some((c) => c.id === next.id) ? cur.map((c) => (c.id === next.id ? next : c)) : [...cur, next])); return next; };
  async function send(id: string | null, patch: Partial<ContactFields>) {
    const body = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, typeof v === "string" && !v.trim() ? null : v]));
    const res = await fetch("/api/contacts", { method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(id ? { id, ...body } : body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { saved: data as Saved } : { error: (data.error as string) ?? "Couldn't save it." };
  }
  async function save(contact: Contact, fields: ContactFields) {
    const r = await send(contact.id, fields);
    if (r.error) return r.error;
    const next = replace(r.saved!);
    if (!contact.id) setOpen({ id: next.id, editing: false });
    setToast({ ok: true, text: `${next.name} saved.` });
    return null;
  }
  // Pinned contacts are Home's "Your circle".
  async function pin(contact: Contact) {
    const r = await send(contact.id, { pinned: !contact.pinned });
    if (r.error) return setToast({ ok: false, text: r.error });
    replace(r.saved!);
    setToast({ ok: true, text: contact.pinned ? `${contact.name} left your circle on Home.` : `${contact.name} is in your circle on Home.` });
  }
  async function touched(contact: Contact) {
    const r = await send(contact.id, { lastContacted: todayYmd() });
    if (r.error) return setToast({ ok: false, text: r.error });
    replace(r.saved!);
    setToast({ ok: true, text: `${contact.name}: marked in touch today.` });
  }
  async function remove(list: Contact[]) {
    if (!window.confirm(`Delete ${list.length === 1 ? list[0].name : `${list.length} contacts`}? This can't be undone.`)) return;
    for (const c of list) await fetch(`/api/contacts?id=${encodeURIComponent(c.id!)}`, { method: "DELETE" });
    setContacts((cur) => cur.filter((c) => !list.some((x) => x.id === c.id)));
    setSelected(new Set()); setOpen(null);
    setToast({ ok: true, text: `Deleted ${list.length === 1 ? list[0].name : `${list.length} contacts`}.` });
  }
  // The phone's .vcf goes up as the request body; the server saves the new contacts and skips ones already here.
  async function importVcf(file: File) {
    setImporting(true);
    try {
      const res = await fetch("/api/contacts/vcf", { method: "POST", headers: { "Content-Type": "text/vcard" }, body: file });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setToast({ ok: false, text: data.error ?? "Import failed." });
      const parts = [`Imported ${data.imported} of ${data.found}`, data.skipped && `${data.skipped} already here`, data.failed && `${data.failed} could not be read (${data.problems.join("; ")})`].filter(Boolean);
      setToast({ ok: true, text: `${parts.join(" · ")}.${data.imported ? " Extra phones and emails are in each contact's notes." : ""}` });
      if (data.imported) load();
    } catch { setToast({ ok: false, text: "Import failed. Check the connection and try again." }); }
    finally { setImporting(false); if (picker.current) picker.current.value = ""; }
  }

  const openContact = open ? (open.id ? contacts.find((c) => c.id === open.id) : blank()) ?? null : null;
  const allChecked = shown.length > 0 && shown.every((r) => selected.has(r.c.id!));

  return (
    <div className={`${s.root} pb-10`}>
      <PageHeader title="Contacts" subtitle="Address book · birthdays, anniversaries and who you haven't spoken to in a while" />
      <div className="px-5 sm:px-8">

      <div className={`${s.cmd} mt-3`}>
        <button type="button" className={s.cmdBtn} disabled={importing} onClick={() => picker.current?.click()} title="A .vcf file exported from iPhone or Android Contacts">{importing ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}{importing ? "Importing…" : "Import .vcf"}</button>
        <a className={s.cmdBtn} href="/api/contacts/vcf" download title="All contacts as one .vcf file for iPhone or Android"><Download size={16} />Export .vcf</a>
        <button type="button" className={s.cmdBtn} onClick={() => { setLoading(true); load(); }}><RefreshCw size={16} />Refresh</button>
        <button type="button" className={`${s.cmdBtn} ${s.danger}`} disabled={!selected.size} onClick={() => remove(contacts.filter((c) => selected.has(c.id!)))}><Trash2 size={16} />Delete{selected.size ? ` (${selected.size})` : ""}</button>
        <input ref={picker} type="file" accept=".vcf,text/vcard,text/x-vcard" className="hidden" tabIndex={-1} aria-label="Contacts file (.vcf)" onChange={(e) => { const f = e.target.files?.[0]; if (f) importVcf(f); }} />
      </div>

      {loading || !ready ? <p className={`py-10 ${s.muted}`}>Loading your contacts…</p> : loadError ? <p className="py-10" style={{ color: "var(--sev-high)" }}>{loadError}</p> : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {TILES.map((t) => (
              <button key={t.key} type="button" aria-pressed={view === t.key} onClick={() => setView(view === t.key && t.key !== "all" ? "all" : t.key)} className={`${s.tile} ${view === t.key ? s.tileOn : ""}`} style={{ borderLeftColor: t.color }}>
                <b style={{ color: t.color }}>{counts[t.key]}</b><span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="relative flex items-center">
              <Search size={14} className={`absolute left-2 ${s.muted}`} aria-hidden />
              <input className={`${s.input} w-[240px]`} style={{ paddingLeft: 28 }} type="search" placeholder="Filter for any field…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter contacts" />
            </label>
            <span className={s.pill}>Relationship ==<select aria-label="Relationship" value={cf.rels.length > 1 ? "multi" : cf.rels[0] ?? ""} onChange={(e) => setF({ rels: e.target.value ? [e.target.value] : [] })}>
              <option value="">All</option>{RELATIONSHIPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}{cf.rels.length > 1 && <option value="multi" disabled>{cf.rels.length} selected</option>}
            </select></span>
            {(q || filtered || view !== "all") && <button type="button" className={s.link} onClick={() => { setQ(""); setCf(NO_FILTERS); setView("all"); }}>Clear filters</button>}
          </div>
          <p className={`mt-2 text-[13px] ${s.muted}`}>Showing {shown.length} of {rows.length} {rows.length === 1 ? "contact" : "contacts"} · {view === "birthdays" || view === "anniversaries" ? "soonest first" : view === "quiet" ? "longest silence first" : "by name"}</p>

          {!contacts.length ? (
            <div className="mt-6 flex flex-col items-start gap-3">
              <p>No contacts yet. Add one, or import the .vcf file exported from your phone.</p>
              <div className="flex gap-2">
                <button type="button" className={s.btn} onClick={() => picker.current?.click()}><Upload size={15} />Import .vcf</button>
                <button type="button" className={s.btnGhost} onClick={() => setOpen({ id: null, editing: true })}><Plus size={15} />Add contact</button>
              </div>
            </div>
          ) : (
            <div className={`${s.card} mt-2 overflow-x-auto`}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th className="w-8"><input type="checkbox" aria-label="Select all" checked={allChecked} onChange={(e) => setSelected(e.target.checked ? new Set(shown.map((r) => r.c.id!)) : new Set())} /></th>
                    <th className="whitespace-nowrap">Name
                      <ColumnFilter label="Name" active={!!cf.name} onClear={() => setF({ name: "" })}>
                        <input className={s.input} type="search" placeholder="Contains…" value={cf.name} onChange={(e) => setF({ name: e.target.value })} aria-label="Name contains" />
                      </ColumnFilter>
                    </th>
                    <th className="max-md:hidden whitespace-nowrap">Relationship
                      <ColumnFilter label="Relationship" active={cf.rels.length > 0} onClear={() => setF({ rels: [] })}>
                        <Checks values={cf.rels} onChange={(rels) => setF({ rels })} options={RELATIONSHIPS.map((o) => [o.value, o.label])}
                          counts={Object.fromEntries(RELATIONSHIPS.map((o) => [o.value, rows.filter((r) => r.c.relationship === o.value).length]))} />
                      </ColumnFilter>
                    </th>
                    <th className="max-sm:hidden whitespace-nowrap">Phone
                      <ColumnFilter label="Phone" active={!!cf.phone || !!cf.phoneText.trim()} onClear={() => setF({ phone: "", phoneText: "" })}>
                        <Radios name="f-phone" value={cf.phone} onChange={(v) => setF({ phone: v })} options={[["", "Any"], ["has", "Has a phone"], ["none", "No phone"]]} />
                        <input className={s.input} type="search" placeholder="Contains, e.g. +91" value={cf.phoneText} onChange={(e) => setF({ phoneText: e.target.value })} aria-label="Phone contains" />
                      </ColumnFilter>
                    </th>
                    <th className="max-lg:hidden whitespace-nowrap">Email
                      <ColumnFilter label="Email" active={!!cf.email || !!cf.emailText.trim()} onClear={() => setF({ email: "", emailText: "" })}>
                        <Radios name="f-email" value={cf.email} onChange={(v) => setF({ email: v })} options={[["", "Any"], ["has", "Has an email"], ["none", "No email"]]} />
                        <input className={s.input} type="search" placeholder="Contains, e.g. gmail.com" value={cf.emailText} onChange={(e) => setF({ emailText: e.target.value })} aria-label="Email contains" />
                      </ColumnFilter>
                    </th>
                    <th className="max-sm:hidden whitespace-nowrap">Next birthday
                      <ColumnFilter label="Next birthday" active={!!cf.birthday} onClear={() => setF({ birthday: "" })}>
                        <Radios name="f-bday" value={cf.birthday} onChange={(v) => setF({ birthday: v })} options={[["", "Any"], ["7", "In the next 7 days"], ["30", "In the next 30 days"], ["month", "This month"], ["has", "Has a birthday"], ["none", "No birthday saved"]]} />
                      </ColumnFilter>
                    </th>
                    <th className="max-xl:hidden whitespace-nowrap">Last in touch
                      <ColumnFilter label="Last in touch" active={!!cf.last} onClear={() => setF({ last: "" })}>
                        <Radios name="f-last" value={cf.last} onChange={(v) => setF({ last: v })} options={[["", "Any"], ["30", "Within 30 days"], ["90", `Within ${STALE_DAYS} days`], ["over", `More than ${STALE_DAYS} days ago`], ["never", "Never recorded"]]} />
                      </ColumnFilter>
                    </th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ c, b, quiet }) => (
                    <tr key={c.id} data-search-id={c.id} className={selected.has(c.id!) || open?.id === c.id ? s.sel : ""}>
                      <td><input type="checkbox" aria-label={`Select ${c.name}`} checked={selected.has(c.id!)} onChange={(e) => setSelected((cur) => { const n = new Set(cur); if (e.target.checked) n.add(c.id!); else n.delete(c.id!); return n; })} /></td>
                      <td>
                        <button type="button" data-search-open className={`${s.link} flex items-center gap-2.5 text-left`} onClick={() => setOpen({ id: c.id, editing: false })}>
                          <Avatar c={c} />
                          <span className="min-w-0"><span className="block font-semibold">{c.name}</span>{(c.company || c.city) && <span className={`block text-[12px] ${s.muted}`}>{[c.company, c.city].filter(Boolean).join(" · ")}</span>}</span>
                        </button>
                      </td>
                      <td className="max-md:hidden"><span className="flex items-center gap-2"><LookBadge kind="contact-relationship" lookKey={c.relationship} name={relLabel(c.relationship)} size={26} /><span className={s.state}>{relLabel(c.relationship)}</span></span></td>
                      <td className="max-sm:hidden whitespace-nowrap">{c.phone ? <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a> : <span className={s.muted}>—</span>}</td>
                      <td className="max-lg:hidden">{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : <span className={s.muted}>—</span>}</td>
                      <td className="max-sm:hidden whitespace-nowrap">{b ? <>{b.date.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} <span className={s.muted}>· {when(b.days)}</span>{b.days <= 7 && <span className={`${s.badge} ml-2 !min-w-0`} style={{ background: "var(--sev-med)" }}>SOON</span>}</> : <span className={s.muted}>—</span>}</td>
                      <td className="max-xl:hidden whitespace-nowrap">{c.lastContacted ? <span style={quiet! > STALE_DAYS ? { color: "var(--sev-med)" } : undefined}>{contactDate(c.lastContacted)} <span className={s.muted}>· {quiet === 0 ? "today" : `${quiet}d ago`}</span></span> : <span className={s.muted}>—</span>}</td>
                      <td className="whitespace-nowrap text-right"><button type="button" className={`${s.cmdBtn} !h-7 ${c.pinned ? "text-accent" : ""}`} aria-pressed={!!c.pinned} aria-label={`Pin ${c.name} to your circle on Home`} title={c.pinned ? "In your circle on Home" : "Pin to your circle on Home"} onClick={() => pin(c)}><Pin size={14} /></button> <button type="button" className={`${s.cmdBtn} !h-7`} aria-label={`Edit ${c.name}`} onClick={() => setOpen({ id: c.id, editing: true })}><Pencil size={14} /><span className="max-2xl:hidden">Edit</span></button></td>
                    </tr>
                  ))}
                  {!shown.length && <tr><td colSpan={8} className={`py-6 text-center ${s.muted}`}>No contacts match these filters.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {openContact && (
        <ContactBlade key={openContact.id ?? "new"} contact={openContact} startEditing={!!open?.editing}
          onSave={(fields) => save(openContact, fields)} onTouched={() => touched(openContact)}
          onDelete={() => remove([openContact])} onClose={() => setOpen(null)} />
      )}

      {toast && <div role="status" className={`${s.toast} liquid-glass`} style={{ color: toast.ok ? "var(--az-tx)" : "var(--sev-high)" }}>{toast.text}</div>}
      </div>
      <Fab label="Add contact" onClick={() => setOpen({ id: null, editing: true })} />
    </div>
  );
}
