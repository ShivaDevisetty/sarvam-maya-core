"use client";

import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccountDetails } from "./AccountDetails";
import { AccountForm } from "./AccountForm";
import { ActionDialog, type Action } from "./ActionDialog";
import { ExportDialog } from "./ExportDialog";
import { ago, Locked, shortDate, vaultApi, type Collection, type Details, type Row } from "./api";
import s from "./vault.module.css";

type Status = { connected: boolean; status: "locked" | "unlocked" | "unauthenticated" | "offline"; lastSync: string | null; viewPasswordSet: boolean; blockedMinutes: number; webVault: string; account?: string };
type View = { name: "list" } | { name: "details"; id: string } | { name: "add" } | { name: "edit"; id: string };

const LockIcon = ({ size = 18, color = "var(--pv-muted)", label }: { size?: number; color?: string; label?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" aria-label={label} aria-hidden={!label} role={label ? "img" : undefined}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);

export function VaultApp() {
  const [status, setStatus] = useState<Status | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [q, setQ] = useState("");
  const [collection, setCollection] = useState("");
  const [view, setView] = useState<View>({ name: "list" });
  const [details, setDetails] = useState<Details | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [toastText, setToastText] = useState("");
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportDue, setExportDue] = useState(false);
  const openExport = useRef(false); // /vault?export=1 (from the Dashboard info bar)
  const toastTimer = useRef<number>(undefined);
  // Files > Documents > Vault links here as /vault?item=<id>&file=<attachmentId>: open that account and its file.
  const pending = useRef<{ item: string; file: string | null } | null>(null);

  const toast = useCallback((t: string) => { setToastText(t); window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToastText(""), 4000); }, []);
  const loadStatus = useCallback(() => vaultApi<Status>("/status").then(setStatus).catch(() => setStatus((cur) => cur && { ...cur, connected: false, status: "offline" })), []);
  const locked = useCallback(() => { setAction(null); setDetails(null); setView({ name: "list" }); setRows([]); loadStatus(); }, [loadStatus]);

  const loadRows = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (collection) params.set("collection", collection);
      const d = await vaultApi<{ accounts: Row[]; collections: Collection[] }>(`/accounts?${params}`);
      setRows(d.accounts); setCollections(d.collections);
    } catch (e) {
      if (e instanceof Locked) locked(); else toast(e instanceof Error ? e.message : "Couldn't load accounts");
    }
  }, [q, collection, locked, toast]);

  const loadDetails = useCallback(async (id: string) => {
    try { setDetails(await vaultApi<Details>(`/accounts/${encodeURIComponent(id)}`)); }
    catch (e) { if (e instanceof Locked) locked(); else toast(e instanceof Error ? e.message : "Couldn't load the account"); }
  }, [locked, toast]);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("export")) { openExport.current = true; window.history.replaceState(null, "", "/vault"); }
    if (p.get("item")) { pending.current = { item: p.get("item")!, file: p.get("file") }; window.history.replaceState(null, "", "/vault"); }
    loadStatus();
  }, [loadStatus]);
  const unlocked = status?.status === "unlocked";
  useEffect(() => { if (!unlocked) return; const t = window.setTimeout(loadRows, 250); return () => window.clearTimeout(t); }, [unlocked, loadRows]);
  // The server locks after 10 idle minutes; checking once a minute brings this page back to the lock screen.
  useEffect(() => { if (!unlocked) return; const id = window.setInterval(loadStatus, 60_000); return () => window.clearInterval(id); }, [unlocked, loadStatus]);
  useEffect(() => { if (view.name === "details" || view.name === "edit") loadDetails(view.id); else setDetails(null); }, [view, loadDetails]);
  useEffect(() => { if (unlocked && pending.current) setView({ name: "details", id: pending.current.item }); }, [unlocked]);
  useEffect(() => {
    if (!unlocked) return;
    vaultApi<{ due: boolean }>("/export").then((d) => setExportDue(d.due)).catch(() => undefined);
    if (openExport.current) { openExport.current = false; setExporting(true); }
  }, [unlocked, exporting]);
  useEffect(() => {
    const p = pending.current;
    if (!p || details?.account.id !== p.item) return;
    pending.current = null;
    const attachment = details.account.attachments.find((a) => a.id === p.file);
    if (attachment) setAction({ kind: "file", account: details.account, attachment });
  }, [details]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("[data-pv-menu]")) setMenu(null); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const refresh = () => { loadRows(); if (view.name === "details") loadDetails(view.id); };
  async function run(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    try { await fn(); if (done) toast(done); refresh(); }
    catch (e) { if (e instanceof Locked) locked(); else toast(e instanceof Error ? e.message : "Something went wrong"); }
    finally { setBusy(false); }
  }
  const sync = () => run(async () => { await vaultApi("/sync", { body: {} }); await loadStatus(); }, "Synced with Vaultwarden");
  const lock = () => run(async () => { await vaultApi("/lock", { body: {} }); locked(); });
  const checkin = (row: Row, force: boolean) => {
    if (force && !window.confirm(`Force check-in of ${row.name}? ${row.checkout?.by} has it checked out. This is logged and shown on the Dashboard.`)) return;
    run(() => vaultApi(`/accounts/${encodeURIComponent(row.id)}/checkin`, { body: { force } }), force ? "Checked in (forced)" : "Checked in");
  };
  const verify = (id: string) => run(() => vaultApi(`/accounts/${encodeURIComponent(id)}/verify`, { body: {} }), "Marked as verified");

  const header = (
    <div className={`${s.topbar} flex flex-wrap items-center justify-between gap-3 px-6 py-3`}>
      <div className="flex items-center gap-2.5 text-[17px] font-bold"><LockIcon size={22} color="var(--pv-blue)" />Pi-Dashboard Password Vault</div>
      <div className="flex flex-wrap items-center gap-3">
        {status && (status.connected
          ? <span className={`${s.pill} ${s.ok}`}><span className={s.dot} />Vaultwarden connected</span>
          : <span className={`${s.pill} ${s.bad}`}><span className={s.dot} />Vaultwarden offline</span>)}
        {status?.lastSync && <span className={`text-[13px] ${s.muted}`} suppressHydrationWarning>Last sync {ago(status.lastSync)}</span>}
        {unlocked && <button type="button" className={s.btnGhost} onClick={() => setExporting(true)}>Monthly export</button>}
        {unlocked && <button type="button" className={s.btnGhost} onClick={sync} disabled={busy}>Sync</button>}
        {unlocked && <button type="button" className={s.btnGhost} onClick={lock} disabled={busy}>Lock vault</button>}
      </div>
    </div>
  );

  return (
    <div className={s.root}>
      {header}
      {!status ? <div className={`p-10 text-center ${s.muted}`}>Checking the vault…</div>
        : status.status === "offline" ? <Offline onRetry={loadStatus} />
        : status.status === "unauthenticated" ? <NotLoggedIn />
        : !unlocked ? <LockScreen status={status} onUnlocked={() => { loadStatus(); }} />
        : view.name === "add" ? <AccountForm collections={collections} onCancel={() => setView({ name: "list" })} onLocked={locked} onSaved={(id) => { toast("Account added"); loadRows(); setView({ name: "details", id }); }} />
        : view.name === "edit" ? (details?.account.id === view.id ? <AccountForm account={details.account} collections={collections} onCancel={() => setView({ name: "details", id: view.id })} onLocked={locked} onSaved={(id) => { toast("Saved"); loadRows(); setView({ name: "details", id }); }} /> : <div className={`p-10 text-center ${s.muted}`}>Loading…</div>)
        : (
          <div className="flex flex-col gap-4 px-6 pb-10 pt-5">
            {!status.viewPasswordSet && (
              <div className={s.warn}>Set your view password before you can show, copy or change passwords: <Link href="/settings?section=security">Settings › Profile &amp; Security</Link>.</div>
            )}
            {exportDue && status.viewPasswordSet && (
              <div className={`${s.note} flex flex-wrap items-center justify-between gap-2`}>This month's locked export is due.<button type="button" className={s.btnOutline} onClick={() => setExporting(true)}>Create it now</button></div>
            )}
            <form className="flex flex-wrap items-center gap-3" onSubmit={(e) => { e.preventDefault(); loadRows(); }}>
              <h1 className="m-0 mr-3 text-2xl font-semibold">Accounts View</h1>
              <label className="flex min-w-[220px] grow">
                <span className="sr-only">Search accounts</span>
                <input type="search" className={`${s.input} grow`} style={{ height: 38 }} placeholder="Search in all accounts, separate strings with spaces" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
              <button type="submit" className={s.btn} style={{ height: 38, padding: "0 22px" }}>Search</button>
              <select aria-label="Collection" className={s.input} style={{ height: 38, fontSize: 14 }} value={collection} onChange={(e) => setCollection(e.target.value)}>
                <option value="">All collections</option>
                {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="button" className={s.btnOutline} style={{ height: 38 }} onClick={() => setView({ name: "add" })}>Add account</button>
            </form>
            <div className={`text-[15px] ${s.body}`}>{rows.length} result{rows.length === 1 ? "" : "s"} for : {q.trim() ? `“${q.trim()}”` : "All accounts"}{collection ? ` in ${collections.find((c) => c.id === collection)?.name}` : ""}</div>

            {view.name === "list" ? (
              <div className={`${s.box} overflow-visible`}>
                <div className={`${s.thead} grid grid-cols-[40px_minmax(0,1fr)_minmax(0,1fr)_90px_128px] gap-3 px-3.5 py-2.5 lg:grid-cols-[48px_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.5fr)_minmax(0,0.6fr)_minmax(0,1fr)_90px_minmax(0,0.9fr)_150px]`}>
                  <span>Status</span><span>Username</span><span>Address</span><span className="max-lg:hidden">Type</span><span className="max-lg:hidden">Collection</span><span className="max-lg:hidden">2-step</span><span>Risk</span><span className="max-lg:hidden">Last changed</span><span />
                </div>
                {rows.map((r) => (
                  <div key={r.id} className={`${s.row} grid grid-cols-[40px_minmax(0,1fr)_minmax(0,1fr)_90px_128px] items-center gap-3 px-3.5 py-2 lg:grid-cols-[48px_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.5fr)_minmax(0,0.6fr)_minmax(0,1fr)_90px_minmax(0,0.9fr)_150px]`}>
                    <span title={r.checkout ? `Checked out by ${r.checkout.byMe ? "you" : r.checkout.by}` : "Available"}>{r.checkout ? <LockIcon label={`Checked out by ${r.checkout.by}`} /> : <span style={{ color: "var(--pv-faint)" }}>-</span>}</span>
                    <button type="button" className={s.nameLink} onClick={() => setView({ name: "details", id: r.id })} title={r.name}>{r.username || r.name}</button>
                    {r.uri ? <a href={r.uri} target="_blank" rel="noopener noreferrer" className="truncate">{r.host}</a> : <span className={`truncate ${s.muted}`}>{r.name}</span>}
                    <span className="max-lg:hidden">{r.type}</span>
                    <span className={`max-lg:hidden ${s.mono} text-[13px]`}>{r.collection}</span>
                    <span className={`max-lg:hidden truncate ${r.twofaEnabled ? "" : s.red}`} title={r.twofaTypes.join(", ")}>{r.twofaEnabled ? `On · ${r.twofaTypes[0] ?? ""}${r.twofaTypes.length > 1 ? ` +${r.twofaTypes.length - 1}` : ""}` : "Off"}</span>
                    <span><span className={`${s.badge} ${r.risk ? s[r.risk.level] : s.unknown}`} title={r.risk?.reasons.join("\n")}>{r.risk?.level ?? "—"}</span></span>
                    <span className={`max-lg:hidden ${r.due ? `${s.orange} font-medium` : ""}`}>{shortDate(r.lastChanged)}{r.due ? " · due" : ""}</span>
                    <span className="relative flex justify-end" data-pv-menu>
                      <span className={s.split}>
                        {r.uri ? <a href={r.uri} target="_blank" rel="noopener noreferrer">Connect</a> : <a aria-disabled className="opacity-50">Connect</a>}
                        <button type="button" aria-label={`More actions for ${r.name}`} aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? null : r.id)}>▾</button>
                      </span>
                      {menu === r.id && (
                        <div className={s.menu} role="menu">
                          <RowMenu row={r} close={() => setMenu(null)} open={() => setView({ name: "details", id: r.id })} act={setAction} checkin={(f) => checkin(r, f)} />
                        </div>
                      )}
                    </span>
                  </div>
                ))}
                {!rows.length && <div className={`p-6 text-center ${s.muted}`}>No accounts found.</div>}
              </div>
            ) : (
              <div className={`${s.box} grid min-h-[560px] lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]`}>
                <div className="max-lg:hidden" style={{ borderRight: "1px solid var(--pv-line)" }}>
                  <div className={`${s.thead} grid grid-cols-[40px_minmax(0,1fr)_minmax(0,1fr)] gap-2.5 px-3.5 py-2.5`}><span>Status</span><span>Username</span><span>Address</span></div>
                  {rows.map((r) => (
                    <button key={r.id} type="button" onClick={() => setView({ name: "details", id: r.id })} className={`${s.rowButton} ${r.id === view.id ? s.selected : ""} grid grid-cols-[40px_minmax(0,1fr)_minmax(0,1fr)] gap-2.5 px-3.5 py-2.5`}>
                      <span>{r.checkout ? <LockIcon size={16} label={`Checked out by ${r.checkout.by}`} /> : <span style={{ color: "var(--pv-faint)" }}>-</span>}</span>
                      <span className="truncate font-medium">{r.username || r.name}</span>
                      <span className={`truncate ${s.body}`}>{r.host ?? r.name}</span>
                    </button>
                  ))}
                </div>
                {details?.account.id === view.id
                  ? <AccountDetails d={details} webVault={status.webVault} onClose={() => setView({ name: "list" })} onAction={setAction} onCheckin={(f) => checkin(details.account, f)} onVerify={() => verify(view.id)} onEdit={() => setView({ name: "edit", id: view.id })} />
                  : <div className={`p-10 text-center ${s.muted}`}>Loading…</div>}
              </div>
            )}
          </div>
        )}
      {exporting && <ExportDialog onClose={() => setExporting(false)} onLocked={locked} toast={toast} />}
      {action && <ActionDialog action={action} onClose={() => setAction(null)} onDone={refresh} onLocked={locked} toast={toast} />}
      {toastText && <div className={s.toast} role="status">{toastText}</div>}
    </div>
  );
}

function RowMenu({ row, close, open, act, checkin }: { row: Row; close: () => void; open: () => void; act: (a: Action) => void; checkin: (force: boolean) => void }) {
  const blocked = !!row.checkout && !row.checkout.byMe;
  const item = (label: string, fn: () => void, disabled = false) => <button key={label} type="button" role="menuitem" disabled={disabled} onClick={() => { close(); fn(); }}>{label}</button>;
  return (
    <>
      {item("Details", open)}
      {item("Show", () => act({ kind: "show", account: row }), blocked)}
      {item("Copy", () => act({ kind: "copy", account: row }), blocked)}
      {item("Change password", () => act({ kind: "change", account: row }), blocked)}
      {!row.checkout && item("Check-out", () => act({ kind: "checkout", account: row }))}
      {row.checkout?.byMe && item("Check-in", () => checkin(false))}
      {blocked && item("Force check-in", () => checkin(true))}
    </>
  );
}

function LockScreen({ status, onUnlocked }: { status: Status; onUnlocked: () => void }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState(status.blockedMinutes ? `Too many wrong master passwords. Try again in ${status.blockedMinutes} minute${status.blockedMinutes === 1 ? "" : "s"}.` : "");
  const [busy, setBusy] = useState(false);
  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true); setError("");
    try { await vaultApi("/unlock", { body: { masterPassword: pw } }); setPw(""); onUnlocked(); }
    catch (err) { setError(err instanceof Error ? err.message : "Couldn't unlock"); setPw(""); }
    finally { setBusy(false); }
  }
  return (
    <div className="flex justify-center px-5 py-20">
      <form onSubmit={unlock} className="flex w-full max-w-[380px] flex-col gap-4 px-6 py-7" style={{ border: "1px solid var(--pv-line)", borderTop: "4px solid var(--pv-blue)", borderRadius: 4 }}>
        <LockIcon size={36} color="var(--pv-blue)" />
        <h1 className="m-0 text-[22px] font-semibold">Vault is locked</h1>
        <div className={`leading-normal ${s.muted}`}>Unlocks your Vaultwarden vault on this Pi{status.account ? ` (${status.account})` : ""}. Your passwords stay encrypted inside Vaultwarden. It locks again after 10 minutes without use.</div>
        <label className={s.field}>Vaultwarden master password
          <input type="password" className={`${s.input} ${error ? s.inputError : ""}`} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" autoFocus />
        </label>
        {error && <div className={s.error} role="alert">{error}</div>}
        <button type="submit" className={s.btn} style={{ height: 40 }} disabled={!pw || busy}>{busy ? "Unlocking…" : "Open vault"}</button>
      </form>
    </div>
  );
}

function Offline({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex justify-center px-5 py-20">
      <div className="flex max-w-[440px] flex-col gap-3">
        <h1 className="m-0 text-[22px] font-semibold">Vaultwarden is offline</h1>
        <div className={s.muted}>The dashboard can&apos;t reach its Vaultwarden helper. Check that the vaultwarden, bw-admin and bw-backup containers are running (see VAULT.md). Nothing is shown while it is offline.</div>
        <button type="button" className={`${s.btnOutline} self-start`} onClick={onRetry}>Try again</button>
      </div>
    </div>
  );
}

function NotLoggedIn() {
  return (
    <div className="flex justify-center px-5 py-20">
      <div className="flex max-w-[520px] flex-col gap-3">
        <h1 className="m-0 text-[22px] font-semibold">One-time setup needed</h1>
        <div className={s.muted}>The Bitwarden CLI for your account isn&apos;t logged in to Vaultwarden yet. Run the one-time login from VAULT.md (docker exec -it dashboard-bw-admin bw login, or dashboard-bw-backup for Admin_Backup), then reload this page.</div>
      </div>
    </div>
  );
}
