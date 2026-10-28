"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPills } from "@/components/ui/FilterPills";
import { AppIcon } from "@/components/icons/AppIcon";
import { AccountDetails } from "./AccountDetails";
import { AccountForm } from "./AccountForm";
import { ActionDialog, type Action } from "./ActionDialog";
import { ExportDialog } from "./ExportDialog";
import { ImportBackupDialog } from "./ImportBackupDialog";
import { RecoveryKitDialog } from "./RecoveryKitDialog";
import { ago, Locked, shortDate, vaultApi, type Collection, type Details, type Row } from "./api";
import {
  isBiometricSupported,
  hasBiometricRegistered,
  registerBiometricUnlock,
  verifyBiometricUnlock,
  clearBiometric,
} from "@/lib/webauthnVault";
import s from "./vault.module.css";

type Status = {
  connected: boolean;
  status: "locked" | "unlocked" | "unauthenticated" | "offline";
  lastSync: string | null;
  viewPasswordSet: boolean;
  blockedMinutes: number;
  webVault: string;
  account?: string;
};
type View = { name: "list" } | { name: "details"; id: string } | { name: "add" } | { name: "edit"; id: string };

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
  const [importing, setImporting] = useState(false);
  const [recoveryKitOpen, setRecoveryKitOpen] = useState(false);
  const [exportDue, setExportDue] = useState(false);
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(15);
  const [bioSupported, setBioSupported] = useState(false);
  const [bioRegistered, setBioRegistered] = useState(false);
  const [enrollBioOpen, setEnrollBioOpen] = useState(false);
  const [enrollPassword, setEnrollPassword] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const openExport = useRef(false);
  const toastTimer = useRef<number>(undefined);
  const pending = useRef<{ item: string; file: string | null } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("maya_vault_autolock");
    if (saved && ["5", "15", "30"].includes(saved)) {
      setAutoLockMinutes(Number(saved));
    }

    isBiometricSupported().then((supported) => {
      setBioSupported(supported);
      if (supported && hasBiometricRegistered()) {
        setBioRegistered(true);
      }
    });

    function handleNewVault() {
      setView({ name: "add" });
    }
    window.addEventListener("vault:new", handleNewVault);
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "new") {
      handleNewVault();
    }
    return () => window.removeEventListener("vault:new", handleNewVault);
  }, []);

  const handleAutoLockChange = (mins: number) => {
    setAutoLockMinutes(mins);
    if (typeof window !== "undefined") {
      localStorage.setItem("maya_vault_autolock", String(mins));
    }
  };

  const toast = useCallback((t: string) => {
    setToastText(t);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastText(""), 4000);
  }, []);

  const loadStatus = useCallback(
    () =>
      vaultApi<Status>("/status")
        .then(setStatus)
        .catch(() => setStatus((cur) => cur && { ...cur, connected: false, status: "offline" })),
    []
  );

  const locked = useCallback(() => {
    setAction(null);
    setDetails(null);
    setView({ name: "list" });
    setRows([]);
    loadStatus();
  }, [loadStatus]);

  const loadRows = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (collection) params.set("collection", collection);
      const d = await vaultApi<{ accounts: Row[]; collections: Collection[] }>(`/accounts?${params}`);
      setRows(d.accounts);
      setCollections(d.collections);
    } catch (e) {
      if (e instanceof Locked) locked();
      else toast(e instanceof Error ? e.message : "Couldn't load accounts");
    }
  }, [q, collection, locked, toast]);

  const loadDetails = useCallback(
    async (id: string) => {
      try {
        setDetails(await vaultApi<Details>(`/accounts/${encodeURIComponent(id)}`));
      } catch (e) {
        if (e instanceof Locked) locked();
        else toast(e instanceof Error ? e.message : "Couldn't load account details");
      }
    },
    [locked, toast]
  );

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("export")) {
      openExport.current = true;
      window.history.replaceState(null, "", "/vault");
    }
    if (p.get("item")) {
      pending.current = { item: p.get("item")!, file: p.get("file") };
      window.history.replaceState(null, "", "/vault");
    }
    loadStatus();
  }, [loadStatus]);

  const unlocked = status?.status === "unlocked";
  useEffect(() => {
    if (!unlocked) return;
    const t = window.setTimeout(loadRows, 250);
    return () => window.clearTimeout(t);
  }, [unlocked, loadRows]);

  // Server locks after 10 idle minutes; checking periodically refreshes lock state
  useEffect(() => {
    if (!unlocked) return;
    const id = window.setInterval(loadStatus, 60_000);
    return () => window.clearInterval(id);
  }, [unlocked, loadStatus]);

  useEffect(() => {
    if (view.name === "details" || view.name === "edit") loadDetails(view.id);
    else setDetails(null);
  }, [view, loadDetails]);

  useEffect(() => {
    if (unlocked && pending.current) setView({ name: "details", id: pending.current.item });
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked) return;
    vaultApi<{ due: boolean }>("/export")
      .then((d) => setExportDue(d.due))
      .catch(() => undefined);
    if (openExport.current) {
      openExport.current = false;
      setExporting(true);
    }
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
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-pv-menu]")) setMenu(null);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const refresh = () => {
    loadRows();
    if (view.name === "details") loadDetails(view.id);
  };

  async function run(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    try {
      await fn();
      if (done) toast(done);
      refresh();
    } catch (e) {
      if (e instanceof Locked) locked();
      else toast(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const sync = () =>
    run(async () => {
      await vaultApi("/sync", { body: {} });
      await loadStatus();
    }, "Vault synchronized");

  const lock = () =>
    run(async () => {
      await vaultApi("/lock", { body: {} });
      locked();
    });

  // Inactivity auto-lock guard & tab visibility change listener
  useEffect(() => {
    if (!unlocked) return;

    let lastActive = Date.now();
    const markActive = () => {
      lastActive = Date.now();
    };

    const events = ["mousedown", "mousemove", "keydown", "touchstart", "scroll"] as const;
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const checkInterval = window.setInterval(() => {
      const idleMs = Date.now() - lastActive;
      const limitMs = autoLockMinutes * 60_000;
      if (idleMs >= limitMs) {
        lock();
      }
    }, 10_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        // Tab hidden / minimized - secure vault immediately
        lock();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(checkInterval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [unlocked, autoLockMinutes]);

  const collectionPillOptions = [
    { value: "", label: "All Collections" },
    ...collections.map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <div className={s.root}>
      <PageHeader
        title="Vault"
        subtitle={
          unlocked
            ? `${rows.length} credential${rows.length === 1 ? "" : "s"} stored · Zero-knowledge encrypted with WebCrypto & PostgreSQL`
            : "Zero-knowledge encrypted client credential store"
        }
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {status && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  status.connected ? (unlocked ? "bg-container text-on-container" : "bg-surface-muted text-muted") : "bg-surface-muted text-danger"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    status.connected ? (unlocked ? "bg-accent" : "bg-muted") : "bg-danger"
                  }`}
                />
                {status.connected ? (unlocked ? "Vault Unlocked" : "Vault Secured") : "Database Offline"}
              </span>
            )}
            {status?.lastSync && (
              <span className="hidden text-xs text-muted sm:inline-block" suppressHydrationWarning>
                Sync {ago(status.lastSync)}
              </span>
            )}
            {unlocked && (
              <>
                <div className="flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted">
                  <AppIcon name="security" size={13} />
                  <span>Lock:</span>
                  <select
                    value={autoLockMinutes}
                    onChange={(e) => handleAutoLockChange(Number(e.target.value))}
                    className="bg-transparent font-semibold text-fg outline-none cursor-pointer"
                    title="Inactivity auto-lock duration"
                  >
                    <option value={5}>5m</option>
                    <option value={15}>15m</option>
                    <option value={30}>30m</option>
                  </select>
                </div>
                <button
                  type="button"
                  className={s.btnGhost}
                  onClick={() => setExporting(true)}
                  title="Export encrypted vault backup or archive"
                >
                  <AppIcon name="download" size={14} />
                  <span>Export Backup</span>
                </button>
                <button
                  type="button"
                  className={s.btnGhost}
                  onClick={() => setImporting(true)}
                  title="Import encrypted vault backup (.enc.json)"
                >
                  <AppIcon name="upload" size={14} />
                  <span>Import Backup</span>
                </button>
                <button
                  type="button"
                  className={s.btnGhost}
                  onClick={() => setRecoveryKitOpen(true)}
                  title="Download Emergency Vault Recovery Kit"
                >
                  <AppIcon name="security" size={14} />
                  <span>Recovery Kit</span>
                </button>
                {bioSupported && (
                  <button
                    type="button"
                    className={s.btnGhost}
                    onClick={() => {
                      if (bioRegistered) {
                        clearBiometric();
                        setBioRegistered(false);
                        toast("Biometric unlock disabled");
                      } else {
                        setEnrollBioOpen(true);
                      }
                    }}
                    title={bioRegistered ? "Biometric unlock active. Click to disable." : "Enable 1-tap Biometric unlock"}
                  >
                    <AppIcon name="privacy" size={14} />
                    <span>{bioRegistered ? "Biometrics: Active" : "Enable Biometrics"}</span>
                  </button>
                )}
                <button
                  type="button"
                  className={s.btnGhost}
                  onClick={sync}
                  disabled={busy}
                  title="Synchronize records"
                >
                  <AppIcon name="refresh" size={14} />
                  <span>Sync</span>
                </button>
                <button
                  type="button"
                  className={s.btn}
                  onClick={lock}
                  disabled={busy}
                  title="Lock vault immediately"
                >
                  <AppIcon name="lock" size={14} />
                  <span>Lock vault</span>
                </button>
              </>
            )}
          </div>
        }
      />

      <div className="flex flex-col gap-6 p-5 sm:p-8">
        {!status ? (
          <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-[var(--shadow)]">
            Checking vault security status…
          </div>
        ) : status.status === "offline" ? (
          <Offline onRetry={loadStatus} />
        ) : status.status === "unauthenticated" ? (
          <NotLoggedIn />
        ) : !unlocked ? (
          <LockScreen status={status} onUnlocked={() => loadStatus()} />
        ) : view.name === "add" ? (
          <AccountForm
            collections={collections}
            onCancel={() => setView({ name: "list" })}
            onLocked={locked}
            onSaved={(id) => {
              toast("Account added");
              loadRows();
              setView({ name: "details", id });
            }}
          />
        ) : view.name === "edit" ? (
          details?.account.id === view.id ? (
            <AccountForm
              account={details.account}
              collections={collections}
              onCancel={() => setView({ name: "details", id: view.id })}
              onLocked={locked}
              onSaved={(id) => {
                toast("Saved");
                loadRows();
                setView({ name: "details", id });
              }}
            />
          ) : (
            <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-[var(--shadow)]">
              Loading account…
            </div>
          )
        ) : (
          <div className="flex flex-col gap-6">
            {!status.viewPasswordSet && (
              <div className={s.warn}>
                Set your view password before you can show, copy or change passwords:{" "}
                <Link href="/settings?section=security" className="font-semibold underline">
                  Settings › Profile &amp; Security
                </Link>
                .
              </div>
            )}
            {exportDue && status.viewPasswordSet && (
              <div className={`${s.note} flex flex-wrap items-center justify-between gap-3`}>
                <span>This month&apos;s encrypted vault export is due.</span>
                <button type="button" className={s.btnOutline} onClick={() => setExporting(true)}>
                  Create it now
                </button>
              </div>
            )}

            {/* Collection Filter Pills (Cashew Style) */}
            {collections.length > 0 && (
              <FilterPills
                value={collection}
                onChange={setCollection}
                options={collectionPillOptions}
              />
            )}

            {/* Action & Search Bar */}
            <form
              className="flex flex-wrap items-center gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                loadRows();
              }}
            >
              <div className="relative flex min-w-[240px] grow items-center">
                <span className="pointer-events-none absolute left-4 text-muted">
                  <AppIcon name="search" size={16} />
                </span>
                <input
                  type="search"
                  className={`${s.input} w-full pl-11`}
                  placeholder="Search in all accounts by username, URL, or name…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <button type="submit" className={s.btn}>
                Search
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-transform active:scale-95"
                onClick={() => setView({ name: "add" })}
              >
                <AppIcon name="add" size={16} />
                <span>Add account</span>
              </button>
            </form>

            <div className="text-xs font-medium text-muted">
              {rows.length} result{rows.length === 1 ? "" : "s"}
              {q.trim() ? ` for “${q.trim()}”` : ""}
              {collection ? ` in ${collections.find((c) => c.id === collection)?.name}` : ""}
            </div>

            {view.name === "list" ? (
              <div className={`${s.box} overflow-visible`}>
                <div className={`${s.thead} grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_90px_100px] gap-3 px-5 py-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,0.6fr)_minmax(0,0.7fr)_minmax(0,1fr)_90px_minmax(0,0.9fr)_100px]`}>
                  <span>Username</span>
                  <span>Address</span>
                  <span className="max-lg:hidden">Type</span>
                  <span className="max-lg:hidden">Collection</span>
                  <span className="max-lg:hidden">2-Step</span>
                  <span>Risk</span>
                  <span className="max-lg:hidden">Last Changed</span>
                  <span className="text-right">Actions</span>
                </div>
                {rows.map((r) => (
                  <div
                    key={r.id}
                    className={`${s.row} grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_90px_100px] items-center gap-3 px-5 py-3.5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,0.6fr)_minmax(0,0.7fr)_minmax(0,1fr)_90px_minmax(0,0.9fr)_100px]`}>
                    <button
                      type="button"
                      className={s.nameLink}
                      onClick={() => setView({ name: "details", id: r.id })}
                      title={r.name}
                    >
                      {r.username || r.name}
                    </button>
                    {r.uri ? (
                      <a href={r.uri} target="_blank" rel="noopener noreferrer" className="truncate text-muted hover:text-accent">
                        {r.host}
                      </a>
                    ) : (
                      <span className={`truncate ${s.muted}`}>{r.name}</span>
                    )}
                    <span className="max-lg:hidden text-xs text-muted">{r.type}</span>
                    <span className={`max-lg:hidden ${s.mono} text-xs text-muted`}>{r.collection}</span>
                    <span
                      className={`max-lg:hidden truncate text-xs ${r.twofaEnabled ? "text-fg" : s.red}`}
                      title={r.twofaTypes.join(", ")}
                    >
                      {r.twofaEnabled
                        ? `On · ${r.twofaTypes[0] ?? ""}${r.twofaTypes.length > 1 ? ` +${r.twofaTypes.length - 1}` : ""}`
                        : "Off"}
                    </span>
                    <span>
                      <span
                        className={`${s.badge} ${r.risk ? s[r.risk.level] : s.unknown}`}
                        title={r.risk?.reasons.join("\n")}
                      >
                        {r.risk?.level ?? "—"}
                      </span>
                    </span>
                    <span className={`max-lg:hidden text-xs ${r.due ? `${s.orange} font-medium` : "text-muted"}`}>
                      {shortDate(r.lastChanged)}
                      {r.due ? " · due" : ""}
                    </span>
                    <div className="relative flex justify-end" data-pv-menu>
                      <button
                        type="button"
                        className={s.btnGhost}
                        aria-haspopup="menu"
                        aria-label={`Actions for ${r.name}`}
                        aria-expanded={menu === r.id}
                        onClick={() => setMenu(menu === r.id ? null : r.id)}
                      >
                        Actions ▾
                      </button>
                      {menu === r.id && (
                        <div className={s.menu} role="menu">
                          <RowMenu
                            row={r}
                            close={() => setMenu(null)}
                            open={() => setView({ name: "details", id: r.id })}
                            act={setAction}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {!rows.length && (
                  <div className="p-12 text-center text-sm text-muted">
                    No accounts found matching your query.
                  </div>
                )}
              </div>
            ) : (
              <div className={`${s.box} grid min-h-[560px] lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]`}>
                <div className="border-r border-line max-lg:hidden">
                  <div className={`${s.thead} grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2.5 px-4 py-3`}>
                    <span>Username</span>
                    <span>Address</span>
                  </div>
                  {rows.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setView({ name: "details", id: r.id })}
                      className={`${s.rowButton} ${
                        r.id === view.id ? s.selected : ""
                      } grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2.5 px-4 py-3`}
                    >
                      <span className="truncate text-sm font-medium">{r.username || r.name}</span>
                      <span className="truncate text-xs text-muted">{r.host ?? r.name}</span>
                    </button>
                  ))}
                </div>
                {details?.account.id === view.id ? (
                  <AccountDetails
                    d={details}
                    webVault={status.webVault}
                    onClose={() => setView({ name: "list" })}
                    onAction={setAction}
                    onEdit={() => setView({ name: "edit", id: view.id })}
                  />
                ) : (
                  <div className="p-12 text-center text-sm text-muted">Loading account details…</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {exporting && <ExportDialog onClose={() => setExporting(false)} onLocked={locked} toast={toast} />}
      {recoveryKitOpen && <RecoveryKitDialog onClose={() => setRecoveryKitOpen(false)} toast={toast} />}
      {enrollBioOpen && (
        <div className={s.modalBackdrop} onClick={() => setEnrollBioOpen(false)}>
          <div className={`${s.modal} max-w-[420px] p-6`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2.5 pb-3 border-b border-line">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-container text-on-container">
                <AppIcon name="privacy" size={18} />
              </span>
              <div>
                <h3 className="text-base font-bold text-fg">Enable Biometric Unlock</h3>
                <p className="text-xs text-muted">Touch ID, Face ID, or Windows Hello</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted leading-relaxed">
              Enter your master password once to register your device hardware authenticator. Your password will be wrapped locally with AES-256-GCM.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!enrollPassword || enrolling) return;
                setEnrolling(true);
                try {
                  const ok = await registerBiometricUnlock(
                    status?.account || "admin",
                    status?.account || "admin@dashboard.local",
                    enrollPassword
                  );
                  if (ok) {
                    setBioRegistered(true);
                    setEnrollBioOpen(false);
                    setEnrollPassword("");
                    toast("Biometric unlock enabled!");
                  } else {
                    toast("Biometric registration cancelled");
                  }
                } catch (err) {
                  toast(err instanceof Error ? err.message : "Failed to register biometrics");
                } finally {
                  setEnrolling(false);
                }
              }}
              className="mt-4 space-y-4"
            >
              <input
                type="password"
                className={s.input}
                placeholder="Enter master password..."
                value={enrollPassword}
                onChange={(e) => setEnrollPassword(e.target.value)}
                autoFocus
                required
              />
              <div className="flex justify-end gap-2">
                <button type="button" className={s.btnGhost} onClick={() => setEnrollBioOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={s.btn} disabled={enrolling}>
                  {enrolling ? "Enrolling…" : "Enroll Biometrics"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {importing && (
        <ImportBackupDialog
          onClose={() => setImporting(false)}
          onRestored={loadRows}
          onLocked={locked}
          toast={toast}
          existingItems={rows}
        />
      )}
      {action && (
        <ActionDialog
          action={action}
          onClose={() => setAction(null)}
          onDone={refresh}
          onLocked={locked}
          toast={toast}
        />
      )}
      {toastText && (
        <div className={s.toast} role="status">
          {toastText}
        </div>
      )}
    </div>
  );
}

function RowMenu({
  row,
  close,
  open,
  act,
}: {
  row: Row;
  close: () => void;
  open: () => void;
  act: (a: Action) => void;
}) {
  const item = (label: string, icon: "eye" | "copy" | "edit" | "document", fn: () => void) => (
    <button
      key={label}
      type="button"
      role="menuitem"
      className="flex items-center gap-2"
      onClick={() => {
        close();
        fn();
      }}
    >
      <AppIcon name={icon} size={15} />
      <span>{label}</span>
    </button>
  );
  return (
    <>
      {item("Details", "document", open)}
      {item("Show", "eye", () => act({ kind: "show", account: row }))}
      {item("Copy", "copy", () => act({ kind: "copy", account: row }))}
      {item("Change password", "edit", () => act({ kind: "change", account: row }))}
    </>
  );
}

function LockScreen({ status, onUnlocked }: { status: Status; onUnlocked: () => void }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState(
    status.blockedMinutes
      ? `Too many incorrect master passwords. Try again in ${status.blockedMinutes} minute${
          status.blockedMinutes === 1 ? "" : "s"
        }.`
      : ""
  );
  const [busy, setBusy] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);
  const [bioRegistered, setBioRegistered] = useState(false);
  const [enableBio, setEnableBio] = useState(true);

  useEffect(() => {
    isBiometricSupported().then((supported) => {
      setBioSupported(supported);
      if (supported && hasBiometricRegistered()) {
        setBioRegistered(true);
      }
    });
  }, []);

  async function unlockWithBiometrics() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const masterPw = await verifyBiometricUnlock();
      if (!masterPw) {
        setError("Biometric verification cancelled or unavailable.");
        return;
      }
      await vaultApi("/unlock", { body: { masterPassword: masterPw } });
      onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't unlock with biometrics");
    } finally {
      setBusy(false);
    }
  }

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true);
    setError("");
    try {
      await vaultApi("/unlock", { body: { masterPassword: pw } });
      if (bioSupported && !bioRegistered && enableBio) {
        try {
          await registerBiometricUnlock(
            status.account || "admin",
            status.account || "admin@dashboard.local",
            pw
          );
          setBioRegistered(true);
        } catch (e) {
          console.warn("Biometric registration skipped:", e);
        }
      }
      setPw("");
      onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't unlock vault");
      setPw("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex justify-center px-4 py-16">
      <form
        onSubmit={unlock}
        className="flex w-full max-w-[420px] flex-col items-center gap-5 rounded-card bg-surface p-8 text-center shadow-[var(--shadow)]"
      >
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-container text-on-container">
          <AppIcon name="lock" size={32} />
        </div>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-fg">Vault Locked</h2>
          <p className="mt-1 text-sm text-muted">
            Zero-knowledge encrypted client storage (PBKDF2 + AES-256-GCM). Enter your master password to decrypt.
          </p>
        </div>

        {bioRegistered && (
          <div className="w-full flex flex-col gap-3">
            <button
              type="button"
              onClick={unlockWithBiometrics}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-container py-2.5 text-sm font-semibold text-on-container shadow-sm transition-transform active:scale-95 disabled:opacity-50"
            >
              <AppIcon name="privacy" size={18} />
              <span>{busy ? "Verifying Passkey…" : "Unlock with Biometrics"}</span>
            </button>
            <div className="relative my-1 w-full text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-line" />
              </div>
              <span className="relative bg-surface px-3 text-xs text-muted">or use master password</span>
            </div>
          </div>
        )}

        <div className="w-full text-left">
          <label className="mb-1.5 block text-xs font-semibold text-muted">Master password</label>
          <input
            type="password"
            className={`${s.input} w-full ${error ? s.inputError : ""}`}
            placeholder="Enter master password…"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            autoComplete="current-password"
            autoFocus={!bioRegistered}
          />
          {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
        </div>

        {bioSupported && !bioRegistered && (
          <label className="flex items-center gap-2 cursor-pointer text-xs text-muted text-left w-full">
            <input
              type="checkbox"
              checked={enableBio}
              onChange={(e) => setEnableBio(e.target.checked)}
              className="rounded border-line text-accent focus:ring-accent"
            />
            <span>Enable Passkey / Biometrics unlock on this device</span>
          </label>
        )}

        <button
          type="submit"
          className="w-full rounded-full bg-accent py-2.5 text-sm font-semibold text-on-accent shadow transition-transform active:scale-95 disabled:opacity-50"
          disabled={!pw || busy}
        >
          {busy ? "Decrypting…" : "Open Vault"}
        </button>

        {bioRegistered && (
          <button
            type="button"
            onClick={() => {
              clearBiometric();
              setBioRegistered(false);
            }}
            className="text-xs text-muted underline hover:text-fg"
          >
            Reset biometric credentials on this device
          </button>
        )}

        <span className="text-xs text-muted">
          Your vault locks automatically after 10 minutes without use.
        </span>
      </form>
    </div>
  );
}

function Offline({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex justify-center px-4 py-16">
      <div className="flex max-w-[440px] flex-col items-center gap-4 rounded-card bg-surface p-8 text-center shadow-[var(--shadow)]">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-surface-muted text-danger">
          <AppIcon name="alert" size={28} />
        </div>
        <h2 className="text-xl font-bold text-fg">Vault Database Offline</h2>
        <p className="text-sm text-muted">
          The dashboard cannot reach its database. Please ensure your database service is running and accessible.
        </p>
        <button type="button" className={s.btn} onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  );
}

function NotLoggedIn() {
  return (
    <div className="flex justify-center px-4 py-16">
      <div className="flex max-w-[460px] flex-col items-center gap-4 rounded-card bg-surface p-8 text-center shadow-[var(--shadow)]">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-surface-muted text-muted">
          <AppIcon name="lock" size={28} />
        </div>
        <h2 className="text-xl font-bold text-fg">Sign-in Required</h2>
        <p className="text-sm text-muted">
          Please sign in to your dashboard account to access encrypted vault items.
        </p>
        <Link href="/login" className={s.btn}>
          Sign in
        </Link>
      </div>
    </div>
  );
}
