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
import { MoveCard } from "./MoveCard";
import { RecoveryKitDialog } from "./RecoveryKitDialog";
import { deviceSecret, Locked, shortDate, vaultApi, type Collection, type Details, type Row } from "./api";
import { ChangeMasterDialog, LockScreen } from "./LockScreen";
import {
  isBiometricSupported,
  hasBiometricRegistered,
  registerBiometricUnlock,
  clearBiometric,
} from "@/lib/webauthnVault";
import { riskWhy } from "@/lib/vault/risk";
import s from "./vault.module.css";

type Status = {
  connected: boolean;
  status: "locked" | "unlocked" | "unauthenticated" | "offline";
  lastSync: string | null;
  viewPasswordSet: boolean;
  blockedMinutes: number;
  keySetUp?: boolean;
  webVault: string;
  account?: string;
};
// The risk tiles above the table; each one filters it. "Low" is the healthy level (accountRisk).
type RiskFilter = "" | "High" | "Medium" | "due" | "no2fa";
const RISK_TILES: { id: Exclude<RiskFilter, "">; label: string; none: string; tint: string; test: (r: Row) => boolean }[] = [
  { id: "High", label: "High risk", none: "No account is high risk.", tint: "bg-tint-pink", test: (r) => r.risk?.level === "High" },
  { id: "Medium", label: "Medium risk", none: "No account is medium risk.", tint: "bg-tint-peach", test: (r) => r.risk?.level === "Medium" },
  { id: "due", label: "Due for change", none: "No password is due for a change.", tint: "bg-tint-yellow", test: (r) => r.due },
  { id: "no2fa", label: "No 2-step", none: "Every account has 2-step on.", tint: "bg-tint-lilac", test: (r) => !r.twofaEnabled },
];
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
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("");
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
  const [changingMaster, setChangingMaster] = useState(false);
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

  // "Not this month": hides the export reminder until the 1st (saved for the account, so it stays hidden elsewhere).
  async function snoozeExport() {
    setExportDue(false);
    await vaultApi("/export", { body: { snooze: true } }).catch(() => setExportDue(true));
  }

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
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const box = (document.activeElement as HTMLElement | null)?.closest("[data-pv-menu]");
      setMenu(null);
      box?.querySelector<HTMLButtonElement>("button[aria-expanded]")?.focus();
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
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

  const tile = RISK_TILES.find((t) => t.id === riskFilter);
  const shown = tile ? rows.filter(tile.test) : rows;

  // Everything that isn't Lock or Add lives in the header's More menu.
  const moreItem = (label: string, icon: "download" | "upload" | "key" | "security" | "privacy", fn: () => void) => (
    <button
      type="button"
      className="flex items-center gap-2"
      onClick={() => {
        setMenu(null);
        fn();
      }}
    >
      <AppIcon name={icon} size={15} />
      <span>{label}</span>
    </button>
  );
  const headerActions = unlocked ? (
    <>
      <div className="relative" data-pv-menu>
        <button
          type="button"
          className={s.btnGhost}
          aria-expanded={menu === "more"}
          onClick={() => setMenu(menu === "more" ? null : "more")}
        >
          <AppIcon name="more" size={14} />
          <span>More</span>
        </button>
        {menu === "more" && (
          <div className={`${s.menu} !w-64 max-sm:!left-0 max-sm:!right-auto`} role="group" aria-label="More vault actions">
            {moreItem("Export encrypted backup", "download", () => setExporting(true))}
            {moreItem("Import backup", "upload", () => setImporting(true))}
            {moreItem("Master password", "key", () => setChangingMaster(true))}
            {moreItem("Passphrase kit", "security", () => setRecoveryKitOpen(true))}
            {bioSupported &&
              moreItem(bioRegistered ? "Turn off passkey unlock" : "Turn on passkey unlock", "privacy", () => {
                if (bioRegistered) {
                  clearBiometric();
                  setBioRegistered(false);
                  toast("Passkey unlock turned off");
                } else {
                  setEnrollBioOpen(true);
                }
              })}
            <label className="flex h-9 items-center gap-2 px-3 text-[13px]">
              <AppIcon name="clock" size={15} />
              <span className="flex-1">Lock after</span>
              <select
                value={autoLockMinutes}
                onChange={(e) => handleAutoLockChange(Number(e.target.value))}
                className="cursor-pointer bg-transparent font-semibold text-fg outline-none"
              >
                <option value={5}>5 min</option>
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
              </select>
            </label>
          </div>
        )}
      </div>
      <button type="button" className={s.btnGhost} onClick={lock} disabled={busy} title="Lock vault now">
        <AppIcon name="lock" size={14} />
        <span>Lock vault</span>
      </button>
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-transform active:scale-95"
        onClick={() => setView({ name: "add" })}
      >
        <AppIcon name="add" size={16} />
        <span>Add account</span>
      </button>
    </>
  ) : undefined;

  const collectionPillOptions = [
    { value: "", label: "All Collections" },
    ...collections.map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <div className={s.root}>
      <PageHeader title="Vault" subtitle={unlocked ? undefined : "Encrypted credential store"} actions={headerActions} />
      <div className="flex flex-wrap items-center justify-center gap-2 px-5 pt-3 sm:px-8">
        {status && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
              status.connected ? (unlocked ? "bg-container text-on-container" : "bg-surface-muted text-muted") : "bg-surface-muted text-danger"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${status.connected ? (unlocked ? "bg-accent" : "bg-muted") : "bg-danger"}`} />
            {status.connected ? (unlocked ? `Unlocked · locks after ${autoLockMinutes} min` : "Vault Secured") : "Database Offline"}
          </span>
        )}
        {unlocked && (
          <span className="text-xs text-muted">
            {rows.length} account{rows.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-6 p-5 sm:p-8">
        {!status ? (
          <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-card">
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
            <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-card">
              Loading account…
            </div>
          )
        ) : (
          <div className="flex flex-col gap-6">
            {!status.viewPasswordSet && (
              <div className={s.warn}>
                Set your view password before you can show, copy or change passwords:{" "}
                <Link href="/settings?section=security" className="font-semibold underline">
                  Settings › Security
                </Link>
                .
              </div>
            )}
            <MoveCard onExport={() => setExporting(true)} onMoved={loadRows} onLocked={locked} />
            {exportDue && status.viewPasswordSet && (
              <div className={`${s.note} flex flex-wrap items-center justify-between gap-3`} role="status">
                <span>This month&apos;s encrypted Vault export is due. It saves a copy you can restore from; nothing leaves this device until you download it.</span>
                <span className="flex flex-wrap gap-2">
                  <button type="button" className={s.btnOutline} onClick={() => void snoozeExport()}>
                    Not this month
                  </button>
                  <button type="button" className={s.btnOutline} onClick={() => setExporting(true)}>
                    Create it now
                  </button>
                </span>
              </div>
            )}

            {view.name === "list" && (rows.length > 0 || tile) && (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Accounts at risk">
                {RISK_TILES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={riskFilter === t.id}
                    onClick={() => setRiskFilter(riskFilter === t.id ? "" : t.id)}
                    className={`flex items-center gap-3 rounded-card px-4 py-3 text-start text-fg transition-transform active:scale-[0.98] ${t.tint} ${
                      riskFilter === t.id ? "ring-2 ring-accent" : ""
                    }`}
                  >
                    <span className="text-2xl font-bold tabular-nums">{rows.filter(t.test).length}</span>
                    <span className="text-sm font-semibold">{t.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Collection Filter Pills (Sarvix Style) */}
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
                <span className="pointer-events-none absolute start-4 text-muted">
                  <AppIcon name="search" size={16} />
                </span>
                <input
                  type="search"
                  className={`${s.input} w-full ps-11`}
                  placeholder="Search in all accounts by username, URL, or name…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <button type="submit" className={s.btn}>
                Search
              </button>
            </form>

            <div className="text-xs font-medium text-muted">
              {shown.length} result{shown.length === 1 ? "" : "s"}
              {q.trim() ? ` for “${q.trim()}”` : ""}
              {collection ? ` in ${collections.find((c) => c.id === collection)?.name}` : ""}
              {tile ? ` · ${tile.label}` : ""}
            </div>

            {view.name === "list" ? (
              <div className={`${s.box} overflow-visible`}>
                <div className={`${s.thead} grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_90px_100px] gap-3 px-5 py-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,0.6fr)_minmax(0,1.1fr)_minmax(0,1fr)_120px_minmax(0,0.9fr)_100px]`}>
                  <span>Username</span>
                  <span>Address</span>
                  <span className="max-lg:hidden">Type</span>
                  <span className="max-lg:hidden">Collection</span>
                  <span className="max-lg:hidden">2-Step</span>
                  <span>Risk</span>
                  <span className="max-lg:hidden">Last Changed</span>
                  <span className="text-end">Actions</span>
                </div>
                {shown.map((r) => (
                  <div
                    key={r.id}
                    className={`${s.row} grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_90px_100px] items-center gap-3 px-5 py-3.5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,0.6fr)_minmax(0,1.1fr)_minmax(0,1fr)_120px_minmax(0,0.9fr)_100px]`}>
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
                      {r.risk && r.risk.level !== "Low" && (
                        <span className="mt-0.5 block truncate text-xs text-muted" title={r.risk.reasons.join("\n")}>
                          {riskWhy(r.risk.reasons)}
                        </span>
                      )}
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
                {!shown.length && (
                  <div className="p-12 text-center text-sm text-muted">
                    {tile && rows.length ? (
                      <>
                        {tile.none}{" "}
                        <button type="button" className="font-semibold text-accent underline" onClick={() => setRiskFilter("")}>
                          Show all
                        </button>
                      </>
                    ) : (
                      "No accounts found matching your query."
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className={`${s.box} grid min-h-[560px] lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]`}>
                <div className="border-e border-line max-lg:hidden">
                  <div className={`${s.thead} grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2.5 px-4 py-3`}>
                    <span>Username</span>
                    <span>Address</span>
                  </div>
                  {shown.map((r) => (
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
      {changingMaster && (
        <ChangeMasterDialog
          account={status?.account}
          onClose={() => {
            setChangingMaster(false);
            setBioRegistered(hasBiometricRegistered());
          }}
          toast={toast}
        />
      )}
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
              Enter your master password once. The passkey then keeps this vault's key on this device, sealed so only it can open it; the password itself isn't stored.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!enrollPassword || enrolling) return;
                setEnrolling(true);
                try {
                  const ok = await registerBiometricUnlock(
                    status?.account || "admin",
                    status?.account || "admin",
                    await deviceSecret(enrollPassword)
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

function Offline({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex justify-center px-4 py-16">
      <div className="flex max-w-[440px] flex-col items-center gap-4 rounded-card bg-surface p-8 text-center shadow-card">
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
      <div className="flex max-w-[460px] flex-col items-center gap-4 rounded-card bg-surface p-8 text-center shadow-card">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-surface-muted text-muted">
          <AppIcon name="lock" size={28} />
        </div>
        <h2 className="text-xl font-bold text-fg">Sign in required</h2>
        <p className="text-sm text-muted">
          Sign in to your Sarvix Core account to open the Vault.
        </p>
        <Link href="/login" className={s.btn}>
          Sign in
        </Link>
      </div>
    </div>
  );
}
