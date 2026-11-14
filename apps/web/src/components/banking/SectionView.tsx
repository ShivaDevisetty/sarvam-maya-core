"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, Lock, Pencil, Plus, Trash2 } from "@/components/icons/lucide";
import { cardHover, formSlide, listContainer, listItem } from "@/lib/motion";
import { formatMoney, TRANSACTION_IN, TRANSACTION_OUT, type Field, type Option, type Row, type SectionConfig } from "@/lib/bankingSections";
import { Card } from "@/components/ui/Card";
import { FilterPills } from "@/components/ui/FilterPills";
import { StatTile } from "@/components/ui/StatTile";
import { DocumentsPanel } from "./DocumentsPanel";
import { InteractiveWallet } from "./InteractiveWallet";
import { FlipCreditCard } from "./FlipCreditCard";
import { Amount } from "@/components/ui/Amount";
import { LookBadge } from "@/components/ui/LookBadge";
import type { LookKind } from "@/lib/looks";

// Net Worth sections whose records get a Cashew picture (bank accounts and cards are drawn as cards).
const LOOK_OF_SECTION: Partial<Record<string, LookKind>> = { loans: "loan", investments: "investment", cash: "cash" };

const inputClass = "w-full rounded-card border border-surface-muted bg-transparent px-3 py-2 text-sm outline-none focus:border-accent";
const cap = (text: string) => text[0].toUpperCase() + text.slice(1);
const today = () => new Date().toISOString().slice(0, 10);

type Form = Record<string, string>;

type Cfg = SectionConfig<string>;

function blankForm(cfg: Cfg): Form {
  const form: Form = {};
  for (const field of cfg.fields) form[field.key] = field.default ?? (field.kind === "date" && field.required ? today() : "");
  return form;
}

function rowToForm(cfg: Cfg, row: Row): Form {
  const form: Form = {};
  for (const field of cfg.fields) {
    const value = row[field.key];
    form[field.key] = field.kind === "secret" || value === null || value === undefined ? "" : field.kind === "date" ? String(value).slice(0, 10) : String(value);
  }
  return form;
}

function display(field: Field, row: Row, accountOptions: Option[]) {
  const value = row[field.key];
  if (value === null || value === undefined || value === "") return null;
  switch (field.kind) {
    case "money": return formatMoney(value, row.currency ?? "USD");
    case "percent": return `${value}%`;
    case "number": return `${value.toLocaleString("en-US")}${field.unit ? ` ${field.unit}` : ""}`;
    case "date": return String(value).slice(0, 10);
    case "day": return `Day ${value}`;
    case "select": return field.options?.find((option) => option.value === value)?.label ?? String(value);
    case "accountRef": return accountOptions.find((option) => option.value === value)?.label ?? null;
    default: return String(value);
  }
}

// A locked value: hidden until the user re-enters their password, then shown for 15 seconds.
function Secret({ apiBase, sectionKey, row, field }: { apiBase: string; sectionKey: string; row: Row; field: Field }) {
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState("");
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (value === null) return;
    const timer = window.setTimeout(() => setValue(null), 15000);
    return () => window.clearTimeout(timer);
  }, [value]);

  if (!row[`has${cap(field.key)}`]) return null;

  async function reveal(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch(`${apiBase}/${sectionKey}/${row.id}/reveal`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ field: field.key, password }) });
    const data = await response.json().catch(() => null);
    if (!response.ok) { setError(data?.error ?? "Could not reveal"); return; }
    setValue(data.value); setAsking(false); setPassword(""); setError("");
  }

  return (
    <div className="text-xs">
      <p className="text-gray-500">{field.label}</p>
      {value !== null ? (
        <p className="flex items-center gap-2 font-mono text-sm">{value} <button onClick={() => setValue(null)} className="font-sans hit text-xs font-medium text-accent">Hide</button></p>
      ) : asking ? (
        <form onSubmit={reveal} className="mt-1 flex flex-wrap items-center gap-2">
          <input type="password" autoFocus autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" className={`${inputClass} !w-40 !py-1`} />
          <button type="submit" className="hit text-xs font-medium text-accent">Show</button>
          <button type="button" onClick={() => { setAsking(false); setError(""); }} className="text-xs text-gray-500">Cancel</button>
          {error && <span className="w-full text-red-600">{error}</span>}
        </form>
      ) : (
        <button onClick={() => setAsking(true)} className="flex items-center gap-1 text-sm font-medium text-accent"><Lock size={13} /> •••• Reveal</button>
      )}
    </div>
  );
}

// apiBase and docs let Fitness and Contacts reuse this with their own routes; Banking uses the defaults. docs={null} hides documents.
export function SectionView({
  cfg,
  accountOptions = [],
  apiBase = "/api/banking",
  docs: docsApi,
  header,
}: {
  cfg: Cfg;
  accountOptions?: Option[];
  apiBase?: string;
  docs?: { api: string; types: Option[] } | null;
  header?: { title: string; subtitle: string };
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<Form>(() => blankForm(cfg));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("all");
  const [docsOpen, setDocsOpen] = useState<string | null>(null);

  async function load() {
    const response = await fetch(`${apiBase}/${cfg.key}`);
    if (response.ok) setRows(await response.json());
    setLoading(false);
  }
  useEffect(() => { load(); }, [cfg.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const filterKey = cfg.filterKey ?? "";
  const filterField = cfg.fields.find((field) => field.key === filterKey);
  const present = filterField?.options?.filter((option) => rows.some((row) => row[filterKey] === option.value)) ?? [];
  const shown = filter === "all" ? rows : rows.filter((row) => row[filterKey] === filter);
  const amountText = (row: Row) => (cfg.formatAmount ? cfg.formatAmount(row) : formatMoney(row[cfg.amountKey], row.currency ?? "USD"));
  const refField = cfg.fields.find((field) => field.kind === "accountRef");
  const tiles = cfg.summary(shown);
  const isCardOrAccount = cfg.key === "cards" || cfg.key === "accounts";

  function openAdd() { setEditing(null); setForm(blankForm(cfg)); setError(""); setShowForm(true); }
  function openEdit(row: Row) { setEditing(row); setForm(rowToForm(cfg, row)); setError(""); setShowForm(true); }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body: Record<string, unknown> = editing ? { id: editing.id } : {};
    for (const field of cfg.fields) {
      if (field.kind === "secret" && !form[field.key]) continue; // blank keeps what is saved
      body[field.key] = form[field.key];
    }
    const response = await fetch(`${apiBase}/${cfg.key}`, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setSaving(false);
    if (!response.ok) { setError((await response.json().catch(() => null))?.error ?? "Could not save"); return; }
    setShowForm(false);
    setEditing(null);
    load();
  }

  async function remove(row: Row) {
    if (!window.confirm(`Delete "${cfg.title(row)}"? Its documents are deleted too. This cannot be undone.`)) return;
    const response = await fetch(`${apiBase}/${cfg.key}?id=${row.id}`, { method: "DELETE" });
    if (response.ok) setRows((current) => current.filter((item) => item.id !== row.id));
  }

  const set = (key: string) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((current) => ({ ...current, [key]: event.target.value }));

  function input(field: Field) {
    const common = { value: form[field.key] ?? "", onChange: set(field.key), className: inputClass, placeholder: field.placeholder };
    switch (field.kind) {
      case "select": return <select {...common}>{field.options!.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;
      case "accountRef": return <select {...common}><option value="">None</option>{accountOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>;
      case "longtext": return <textarea {...common} rows={2} maxLength={1000} />;
      case "date": return <input {...common} type="date" required={field.required} />;
      case "money": return <input {...common} type="number" step="0.01" required={field.required} />;
      case "percent": return <input {...common} type="number" step="0.001" min="0" max="100" />;
      case "number": return <input {...common} type="number" step={field.int ? 1 : "any"} min={field.negative ? undefined : 0} max={field.max} required={field.required} />;
      case "day": return <input {...common} type="number" min="1" max="31" />;
      case "currency": return <input {...common} required maxLength={3} className={`${inputClass} uppercase`} />;
      case "last4": return <input {...common} inputMode="numeric" pattern="\d{4}" maxLength={4} />;
      case "expiry": return <input {...common} pattern="(0[1-9]|1[0-2])/\d{2}" maxLength={5} />;
      case "url": return <input {...common} type="url" maxLength={200} />;
      case "secret": return <input {...common} type="password" autoComplete="off" maxLength={64} placeholder={editing?.[`has${cap(field.key)}`] ? "Saved. Type to replace" : "Stored encrypted"} />;
      default: return <input {...common} required={field.required} maxLength={120} />;
    }
  }

  const detailFields = (row: Row) => {
    const heading = `${cfg.title(row)} ${cfg.subtitle(row)}`;
    return cfg.fields.filter((field) => {
      if (["currency", "last4", "notes", "note", "accountRef", cfg.amountKey].includes(field.key) || field.kind === "secret") return false;
      const text = display(field, row, accountOptions);
      return text !== null && !((field.kind === "text" || field.kind === "date") && heading.includes(text));
    });
  };

  const actions = (row: Row) => (
    <div className="flex shrink-0 gap-1">
      {docsApi !== null && <button onClick={() => setDocsOpen(docsOpen === row.id ? null : row.id)} aria-label={`Documents for ${cfg.title(row)}`} className={`rounded-lg p-2 hover:bg-surface-muted hover:text-accent ${docsOpen === row.id ? "text-accent" : "text-gray-500"}`}><FileText size={16} /></button>}
      <button onClick={() => openEdit(row)} aria-label={`Edit ${cfg.title(row)}`} className="rounded-lg p-2 text-gray-500 hover:bg-surface-muted hover:text-accent"><Pencil size={16} /></button>
      <button onClick={() => remove(row)} aria-label={`Delete ${cfg.title(row)}`} className="rounded-lg p-2 text-gray-500 hover:bg-surface-muted hover:text-red-600"><Trash2 size={16} /></button>
    </div>
  );

  const docs = (row: Row) => docsOpen === row.id && (
    <div className="border-t border-surface-muted pt-4">
      <p className="mb-3 text-sm font-semibold">Documents</p>
      <DocumentsPanel ownerRef={`${cfg.key}:${row.id}`} defaultDocType={cfg.defaultDocType} api={docsApi?.api} docTypes={docsApi?.types} />
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {header ? (
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{header.title}</h2>
            <p className="text-xs text-muted">{header.subtitle}</p>
          </div>
        ) : <div />}
        <button onClick={openAdd} className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90"><Plus size={16} /> Add {cfg.singular}</button>
      </div>

      <AnimatePresence initial={false}>
        {showForm && (
          <motion.form {...formSlide} onSubmit={save} className="overflow-hidden rounded-card border border-surface-muted bg-surface p-6">
            <h2 className="mb-4 text-lg font-semibold">{editing ? `Edit ${cfg.singular}` : `New ${cfg.singular}`}</h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {cfg.fields.map((field) => (
                <label key={field.key} className={`flex flex-col gap-1 text-sm ${field.kind === "longtext" ? "md:col-span-2 xl:col-span-3" : ""}`}>
                  <span className="flex items-center gap-1 text-gray-500">{field.kind === "secret" && <Lock size={12} />}{field.label}{field.required && <span className="text-red-600">*</span>}</span>
                  {input(field)}
                  {field.hint && <span className="text-xs text-gray-500">{field.hint}</span>}
                </label>
              ))}
            </div>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button type="submit" disabled={saving} className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-card px-4 py-2 text-sm font-medium text-gray-500 hover:bg-surface-muted">Cancel</button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {loading ? (
        <Card tint="mint"><p className="text-center text-sm text-emerald-800">Loading...</p></Card>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-6">
          {isCardOrAccount && (
            <div className="flex w-full flex-col items-center justify-center rounded-card bg-surface p-6 shadow-md">
              <InteractiveWallet
                rows={rows}
                sectionKey={cfg.key}
                currency="USD"
                onAddCard={openAdd}
              />
            </div>
          )}
          <div className="w-full rounded-card border border-dashed border-surface-muted bg-surface p-12 text-center">
            <p className="text-sm font-medium">No {cfg.label.toLowerCase()} yet</p>
            <button onClick={openAdd} className="mt-2 hit text-xs font-medium text-accent">Add your first {cfg.singular}</button>
          </div>
        </div>
      ) : (
        <>
          {/* Interactive Leather Wallet Showcase */}
          {isCardOrAccount && (
            <div className="flex flex-col items-center justify-center rounded-card bg-surface p-6 shadow-card">
              <InteractiveWallet
                rows={rows}
                sectionKey={cfg.key}
                currency={rows[0]?.currency ?? "USD"}
                onCardClick={(row) => {
                  const el = document.getElementById(`card-${row.id}`);
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                    el.classList.add("ring-2", "ring-accent");
                    setTimeout(() => el.classList.remove("ring-2", "ring-accent"), 2000);
                  } else {
                    openEdit(row);
                  }
                }}
                onAddCard={openAdd}
              />
            </div>
          )}

          {tiles.length > 0 && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{tiles.map((tile) => <StatTile key={tile.label} tint="mint" label={tile.label} value={tile.value} sublabel={tile.sublabel} sparkline={tile.sparkline} />)}</div>}

          {present.length > 1 && <FilterPills<string> value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, ...present.map((option) => ({ value: option.value, label: option.label }))]} />}

          {cfg.layout === "rows" ? (
            <ul className="divide-y divide-surface-muted rounded-card bg-surface shadow-card">
              {shown.map((row) => {
                const sign = cfg.key !== "transactions" ? "" : TRANSACTION_IN.includes(row.type) ? "+" : TRANSACTION_OUT.includes(row.type) ? "-" : "";
                const badge = filterField ? display(filterField, row, accountOptions) : null;
                return (
                  <li key={row.id} data-search-id={row.id} className="flex flex-col gap-3 p-4">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{cfg.title(row)}</p>
                        <p className="truncate text-xs text-gray-500">{[cfg.subtitle(row), refField && display(refField, row, accountOptions)].filter(Boolean).join(" · ")}</p>
                      </div>
                      {badge && <span className="hidden rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-gray-500 sm:inline">{badge}</span>}
                      <p className="w-32 shrink-0 text-right text-sm"><Amount direction={sign === "+" ? "in" : sign === "-" ? "out" : null}>{amountText(row)}</Amount></p>
                      {actions(row)}
                    </div>
                    {(row.note || row.notes) && <p className="text-xs text-gray-500">{row.note || row.notes}</p>}
                    {docs(row)}
                  </li>
                );
              })}
            </ul>
          ) : (
            <motion.div key={filter} variants={listContainer} initial="initial" animate="animate" className="grid items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((row) => (
                <motion.div key={row.id} data-search-id={row.id} variants={listItem} {...(docsOpen === row.id ? {} : cardHover)}>
                  {isCardOrAccount ? (
                    <div id={`card-${row.id}`} className="transition-all duration-300 rounded-2xl">
                      <FlipCreditCard
                        row={row}
                        sectionKey={cfg.key}
                        currency={row.currency ?? "USD"}
                        onEdit={openEdit}
                        onDelete={remove}
                        onToggleDocs={docsApi !== null ? (id) => setDocsOpen(docsOpen === id ? null : id) : undefined}
                        docsOpen={docsOpen === row.id}
                        renderDocs={docs(row)}
                        renderSecrets={
                          cfg.fields.filter((field) => field.kind === "secret").length > 0 ? (
                            <div className="flex flex-col gap-2 pt-1">
                              {cfg.fields
                                .filter((field) => field.kind === "secret")
                                .map((field) => (
                                  <Secret key={field.key} apiBase={apiBase} sectionKey={cfg.key} row={row} field={field} />
                                ))}
                            </div>
                          ) : null
                        }
                      />
                    </div>
                  ) : (
                    <Card className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        {LOOK_OF_SECTION[cfg.key] && <LookBadge kind={LOOK_OF_SECTION[cfg.key]!} lookKey={row.id} name={cfg.title(row)} size={44} />}
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-lg font-semibold">{cfg.title(row)}</h2>
                          <p className="truncate text-xs text-gray-500">{cfg.subtitle(row)}</p>
                        </div>
                        {actions(row)}
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">{cfg.amountLabel}</p>
                        <p className={`text-3xl font-bold tracking-tight ${row[cfg.amountKey] < 0 ? "text-red-600" : ""}`}>{amountText(row)}</p>
                      </div>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                        {[...(cfg.derived?.(row) ?? []).map((item) => ({ label: item.label, text: item.value, url: false })), ...detailFields(row).map((field) => ({ label: field.label, text: display(field, row, accountOptions)!, url: field.kind === "url" }))].map((item) => (
                          <div key={item.label} className="min-w-0"><dt className="text-gray-500">{item.label}</dt><dd className="truncate text-sm font-medium">{item.url ? <a href={item.text} target="_blank" rel="noreferrer" className="text-accent">{item.text}</a> : item.text}</dd></div>
                        ))}
                        {cfg.fields.filter((field) => field.kind === "secret").map((field) => <Secret key={field.key} apiBase={apiBase} sectionKey={cfg.key} row={row} field={field} />)}
                      </dl>
                      {row.notes && <p className="text-sm text-gray-500">{row.notes}</p>}
                      {docs(row)}
                    </Card>
                  )}
                </motion.div>
              ))}
            </motion.div>
          )}
        </>
      )}
    </div>
  );
}
