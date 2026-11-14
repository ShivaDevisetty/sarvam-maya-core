"use client";
import { CloseButton } from "@/components/ui/CloseButton";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarCheck, Cake, Info, Loader2, Mail, Pencil, Phone, Save, Trash2, Undo2 } from "@/components/icons/lucide";
import { contactDate, daysSince, nextOccurrence, RELATIONSHIPS, when } from "@/lib/contactSections";
import { NO_YEAR } from "@/lib/vcard";
import s from "@/components/identity/identity.module.css";
import { dateLocale, hour12 } from "@/lib/displayState";

export type Contact = {
  id: string | null; name: string; relationship: string; phone: string; email: string; birthday: string; anniversary: string;
  company: string; city: string; lastContacted: string; notes: string; createdAt: string | null; lastUpdated: string | null;
  pinned?: boolean; // in Home's "Your circle"
};
export type ContactFields = Omit<Contact, "id" | "createdAt" | "lastUpdated">;

export const REL_COLOR: Record<string, string> = { family: "#db2777", friend: "#0078d4", colleague: "#107c10", professional: "#038387", neighbour: "#ca5010", other: "#605e5c" };
export const relLabel = (v: string) => RELATIONSHIPS.find((o) => o.value === v)?.label ?? v;
export const STALE_DAYS = 90;

export function Avatar({ c, size = 28 }: { c: { name: string; relationship: string }; size?: number }) {
  const initials = c.name.trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] ?? "").join("").toUpperCase();
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.38, background: REL_COLOR[c.relationship] ?? REL_COLOR.other }}>{initials || "?"}</span>;
}

const TABS = ["Overview", "Notes", "Properties"] as const;
type Tab = (typeof TABS)[number];
const fieldsOf = (c: Contact): ContactFields => ({ name: c.name, relationship: c.relationship, phone: c.phone, email: c.email, birthday: c.birthday, anniversary: c.anniversary, company: c.company, city: c.city, lastContacted: c.lastContacted, notes: c.notes });
const stamp = (iso: string | null) => (iso ? new Date(iso).toLocaleString(dateLocale(), { hour12: hour12(),  dateStyle: "medium", timeStyle: "short" }) : "—");

// One contact as an Azure-style blade (same frame as My IDs): command bar, left menu, Overview with Essentials
// and what is coming up. Edit turns Essentials into a form; nothing is saved until Save.
export function ContactBlade({ contact, startEditing, onSave, onTouched, onDelete, onClose }: {
  contact: Contact; startEditing: boolean;
  onSave: (fields: ContactFields) => Promise<string | null>; // error message, or null when saved
  onTouched: () => Promise<void>; onDelete: () => void; onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("Overview");
  const [editing, setEditing] = useState(startEditing || !contact.id);
  const [form, setForm] = useState<ContactFields>(() => fieldsOf(contact));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!editing) setForm(fieldsOf(contact)); }, [contact, editing]);
  const dirty = editing && JSON.stringify(form) !== JSON.stringify(fieldsOf(contact));
  const close = () => { if (dirty && !window.confirm("Discard your changes?")) return; onClose(); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (patch: Partial<ContactFields>) => setForm((cur) => ({ ...cur, ...patch }));
  const noYear = form.birthday.startsWith(`${NO_YEAR}-`);
  async function save() {
    if (!form.name.trim()) return setError("Give the contact a name.");
    setBusy(true); setError("");
    const problem = await onSave({ ...form, name: form.name.trim(), notes: form.notes.trim() });
    setBusy(false);
    if (problem) setError(problem); else setEditing(false);
  }
  const discard = () => { if (!contact.id) return close(); setForm(fieldsOf(contact)); setError(""); setEditing(false); };

  const b = nextOccurrence(contact.birthday), a = nextOccurrence(contact.anniversary);
  const quiet = contact.lastContacted ? daysSince(contact.lastContacted) : null;
  const banner = b && b.days <= 7 ? { tone: "var(--ok-bg)", Icon: Cake, color: "var(--sev-ok)", text: `Birthday ${when(b.days)}${b.years !== null ? `: turns ${b.years}` : ""}.` }
    : quiet !== null && quiet > STALE_DAYS ? { tone: "var(--warn-bg)", Icon: AlertTriangle, color: "var(--sev-med)", text: `Not in touch for ${quiet} days.` }
    : !contact.phone && !contact.email ? { tone: "var(--warn-bg)", Icon: Info, color: "var(--sev-low)", text: "No phone or email saved." } : null;
  const suggestion = b && b.days <= 7 ? `Send wishes ${when(b.days)}, then use Mark in touch.`
    : quiet !== null && quiet > STALE_DAYS ? "Call or message to catch up, then use Mark in touch."
    : quiet === null ? "Use Mark in touch after you next speak, to keep track." : null;
  const name = contact.name || "New contact";

  return (
    <div className={s.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <section className={`${s.blade} liquid-glass`} role="dialog" aria-modal="true" aria-labelledby="blade-title">
        <header className={s.titlebar}>
          <span className={s.winTitle}>Contacts</span>
          <CloseButton onClose={close} />
        </header>
        <div className="px-5 pt-3">
          <div className="flex items-start gap-3">
            <Avatar c={editing ? form : contact} size={40} />
            <div className="min-w-0 flex-1">
              <h2 id="blade-title" className="truncate text-xl font-semibold">{name}</h2>
              <p className={`text-[13px] ${s.muted}`}>{contact.id ? [relLabel(contact.relationship), contact.company, contact.city].filter(Boolean).join(" · ") : "New contact"}</p>
            </div>
          </div>
        </div>
        <div className={`${s.cmd} mt-2 px-3`}>
          {editing ? (
            <>
              <button type="button" className={s.cmdBtn} disabled={busy} onClick={() => { setTab("Overview"); save(); }}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}Save</button>
              <button type="button" className={s.cmdBtn} disabled={busy} onClick={discard}><Undo2 size={16} />{contact.id ? "Discard changes" : "Discard"}</button>
            </>
          ) : (
            <>
              <button type="button" className={s.cmdBtn} onClick={() => { setEditing(true); setTab("Overview"); }}><Pencil size={16} />Edit</button>
              {contact.phone ? <a className={s.cmdBtn} href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}><Phone size={16} />Call</a> : <button type="button" className={s.cmdBtn} disabled><Phone size={16} />Call</button>}
              {contact.email ? <a className={s.cmdBtn} href={`mailto:${contact.email}`}><Mail size={16} />Email</a> : <button type="button" className={s.cmdBtn} disabled><Mail size={16} />Email</button>}
              <button type="button" className={s.cmdBtn} disabled={busy} onClick={async () => { setBusy(true); await onTouched(); setBusy(false); }}><CalendarCheck size={16} />Mark in touch today</button>
            </>
          )}
          {contact.id && <button type="button" className={`${s.cmdBtn} ${s.danger}`} onClick={onDelete}><Trash2 size={16} />Delete</button>}
        </div>

        <div className="grid min-h-0 flex-1 md:grid-cols-[180px_minmax(0,1fr)]">
          <nav className={`${s.bladeMenu} max-md:flex max-md:overflow-x-auto max-md:border-b max-md:border-r-0 max-md:py-0`} aria-label="Contact sections">
            {(contact.id ? TABS : TABS.slice(0, 1)).map((t) => (
              <button key={t} type="button" aria-current={tab === t} className={`${s.menuItem} ${tab === t ? s.menuOn : ""} max-md:shrink-0 max-md:whitespace-nowrap`} onClick={() => setTab(t)}>{t}</button>
            ))}
          </nav>

          <div className="min-w-0 overflow-y-auto px-5 py-4">
            {tab === "Overview" && (editing ? (
              <form className="flex max-w-[640px] flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
                <h3 className={s.sectionTitle}>{contact.id ? "Edit essentials" : "New contact"}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">Name<input className={s.input} value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} autoFocus required /></label>
                  <label className="flex flex-col gap-1">Relationship<select className={s.input} value={form.relationship} onChange={(e) => set({ relationship: e.target.value })}>{RELATIONSHIPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
                  <label className="flex flex-col gap-1">Phone<input className={s.input} type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+91 98xxx xxxxx" maxLength={120} /></label>
                  <label className="flex flex-col gap-1">Email<input className={s.input} type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@example.com" maxLength={120} /></label>
                  <label className="flex flex-col gap-1">Birthday
                    <input className={s.input} type="date" value={form.birthday} onChange={(e) => set({ birthday: e.target.value && noYear ? `${NO_YEAR}${e.target.value.slice(4)}` : e.target.value })} />
                    <span className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="h-4 w-4" disabled={!form.birthday} checked={noYear} onChange={(e) => set({ birthday: e.target.checked ? `${NO_YEAR}${form.birthday.slice(4)}` : `${new Date().getFullYear()}${form.birthday.slice(4)}` })} />Year not known</span>
                  </label>
                  <label className="flex flex-col gap-1">Anniversary<input className={s.input} type="date" value={form.anniversary} onChange={(e) => set({ anniversary: e.target.value })} /></label>
                  <label className="flex flex-col gap-1">Company or role<input className={s.input} value={form.company} onChange={(e) => set({ company: e.target.value })} placeholder="Family doctor, Infosys" maxLength={120} /></label>
                  <label className="flex flex-col gap-1">City<input className={s.input} value={form.city} onChange={(e) => set({ city: e.target.value })} maxLength={120} /></label>
                  <label className="flex flex-col gap-1">Last in touch<input className={s.input} type="date" value={form.lastContacted} onChange={(e) => set({ lastContacted: e.target.value })} /></label>
                </div>
                <label className="flex flex-col gap-1">Notes<textarea className={s.input} style={{ height: "auto", padding: 8 }} rows={4} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={1000} /></label>
                {error && <p role="alert" className="text-[13px]" style={{ color: "var(--sev-high)" }}>{error}</p>}
                <div className="flex gap-2">
                  <button type="submit" className={s.btn} disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : null}{busy ? "Saving" : "Save"}</button>
                  <button type="button" className={s.btnGhost} onClick={discard}>Cancel</button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-5">
                {banner && <div className={s.banner} style={{ background: banner.tone }}><banner.Icon size={16} style={{ color: banner.color, flexShrink: 0, marginTop: 2 }} /><span>{banner.text}</span></div>}
                <div>
                  <h3 className={s.sectionTitle}>Essentials</h3>
                  <div className={s.kv}>
                    <div><span>Relationship</span><span><span className={s.state}>{relLabel(contact.relationship)}</span></span></div>
                    <div><span>Phone</span><span>{contact.phone ? <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a> : "—"}</span></div>
                    <div><span>Email</span><span className="truncate">{contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : "—"}</span></div>
                    <div><span>Company or role</span><span>{contact.company || "—"}</span></div>
                    <div><span>City</span><span>{contact.city || "—"}</span></div>
                    <div><span>Last in touch</span><span>{contact.lastContacted ? `${contactDate(contact.lastContacted)} · ${quiet === 0 ? "today" : `${quiet} days ago`}` : "—"}</span></div>
                  </div>
                </div>
                <div>
                  <h3 className={s.sectionTitle}>Coming up</h3>
                  {!b && !a ? <p className={s.muted}>No birthday or anniversary saved.</p> : (
                    <div className="flex flex-wrap gap-3">
                      {b && <div className={s.node} style={{ borderTopColor: "var(--sev-med)" }}><small>Birthday · {contactDate(contact.birthday)}</small><b>{b.date.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} · {when(b.days)}</b>{b.years !== null ? `Turns ${b.years}` : "Age not known"}</div>}
                      {a && <div className={s.node} style={{ borderTopColor: "var(--sev-info)" }}><small>Anniversary · {contactDate(contact.anniversary)}</small><b>{a.date.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} · {when(a.days)}</b>{a.years !== null ? `${a.years} years` : ""}</div>}
                    </div>
                  )}
                </div>
                {suggestion && <div className={s.remedy}><b>Suggestion</b><p className="mt-1">{suggestion}</p></div>}
                {contact.notes && <div><h3 className={s.sectionTitle}>Notes</h3><p className="whitespace-pre-wrap">{contact.notes}</p></div>}
              </div>
            ))}

            {tab === "Notes" && (
              <div className="flex max-w-[640px] flex-col gap-3">
                <p className="whitespace-pre-wrap">{contact.notes || <span className={s.muted}>No notes yet.</span>}</p>
                <button type="button" className={`${s.btnGhost} self-start`} onClick={() => { setEditing(true); setTab("Overview"); }}><Pencil size={14} />Edit notes</button>
              </div>
            )}

            {tab === "Properties" && (
              <div className={s.kv}>
                <div><span>Record ID</span><span className={`${s.mono} break-all text-[13px]`}>{contact.id ?? "not saved"}</span></div>
                <div><span>Created</span><span>{stamp(contact.createdAt)}</span></div>
                <div><span>Last updated</span><span>{stamp(contact.lastUpdated)}</span></div>
                <div><span>Birthday year</span><span>{contact.birthday ? (contact.birthday.startsWith(`${NO_YEAR}-`) ? "Not known" : contact.birthday.slice(0, 4)) : "—"}</span></div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
