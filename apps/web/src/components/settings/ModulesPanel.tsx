"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell, Calendar, CalendarDays, ChevronRight, Download, Folder, Globe, HardDrive, Images, Landmark, ListChecks,
  Lock, Navigation, NotebookPen, Plane, Scale, Shield, Trash2, Upload, Wallet,
} from "@/components/icons/lucide";
import { ActionRow, MacCard, MacToggle, SettingsPanel } from "@/components/settings/MacControls";
import { CashflowSettings, type AutoPaySettings } from "@/components/settings/CashflowSettings";
import { SyncSheet } from "@/components/calendar/SyncSheet";
import { WeighInCsvImport } from "@/components/fitness/WeighInCsvImport";
import { DEFAULT_LAYERS, readLayers, writeLayers, type CalendarLayers } from "@/lib/calendarLayers";

// Settings › Modules (since 2026-11-20): one settings page per module, holding what that module lets you set, gathered
// from where it lived (Calendar's sync and layers, Vault's auto-lock, Fitness's weigh-in import, Cashflow's tools).
// Calendar layers and Vault's auto-lock are saved on this device, as they always were; the rest on the account.
type ModuleId = "cashflow" | "wealth" | "calendar" | "todo" | "notes" | "fitness" | "journey" | "travel" | "files" | "ids" | "vault";
const MODULES: { id: ModuleId; label: string; icon: typeof Wallet; sub: string }[] = [
  { id: "cashflow", label: "Cashflow", icon: Wallet, sub: "Bill Splitter · Auto Pay · statement import · accounts" },
  { id: "wealth", label: "Wealth", icon: Landmark, sub: "Accounts counted · net worth currency" },
  { id: "calendar", label: "Calendar", icon: CalendarDays, sub: "Google Calendar & iPhone sync · holidays" },
  { id: "todo", label: "To-Do", icon: ListChecks, sub: "Lists · tasks in Calendar · reminders" },
  { id: "notes", label: "Notes", icon: NotebookPen, sub: "Recently deleted" },
  { id: "fitness", label: "Fitness", icon: Scale, sub: "Import weigh-ins · export" },
  { id: "journey", label: "My Journey", icon: Navigation, sub: "Nothing to set yet" },
  { id: "travel", label: "Travel", icon: Plane, sub: "Trips in Calendar · export" },
  { id: "files", label: "Files", icon: Folder, sub: "Google Drive · thumbnails · trash" },
  { id: "ids", label: "My IDs", icon: Shield, sub: "Renewals in Calendar · expiry alerts · export" },
  { id: "vault", label: "Vault", icon: Lock, sub: "Auto-lock · keys and backup" },
];
export const isModuleId = (v: string | null): v is ModuleId => MODULES.some((m) => m.id === v);
const SELECT = "max-w-[12rem] rounded-full bg-container/60 px-3.5 py-2 text-sm text-fg";
const VAULT_AUTOLOCK_KEY = "maya_vault_autolock"; // the Vault's own key (components/vault/VaultApp.tsx); 15 minutes until set
const chevron = <ChevronRight size={22} className="shrink-0 text-fg/60" />;

export function ModulesPanel({ autoPay, currency, onSaved, initial }: { autoPay: AutoPaySettings; currency: string; onSaved: () => void; initial: ModuleId | null }) {
  const [open, setOpen] = useState<ModuleId | null>(initial);
  const router = useRouter();
  const back = () => {
    setOpen(null);
    if (initial) router.replace("/settings?section=modules", { scroll: false }); // a reload shows the list, not the module
  };

  if (open === "cashflow") return <CashflowSettings initial={autoPay} onSaved={onSaved} onBack={back} />;
  if (open) return <ModulePage id={open} currency={currency} onBack={back} />;
  return (
    <SettingsPanel title="Modules">
      <MacCard title="Each module's settings, in one place">
        {MODULES.map((m) => <ActionRow key={m.id} icon={m.icon} title={m.label} sub={m.sub} onClick={() => setOpen(m.id)} right={chevron} />)}
      </MacCard>
    </SettingsPanel>
  );
}

function ModulePage({ id, currency, onBack }: { id: Exclude<ModuleId, "cashflow">; currency: string; onBack: () => void }) {
  const label = MODULES.find((m) => m.id === id)!.label;
  const [layers, setLayers] = useState<CalendarLayers>(DEFAULT_LAYERS);
  const [syncOpen, setSyncOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [storage, setStorage] = useState<{ thumbnails: boolean; trashDays: number } | null>(null);
  const [autoLock, setAutoLock] = useState("15");
  const [error, setError] = useState("");

  useEffect(() => {
    setLayers(readLayers());
    try { const saved = localStorage.getItem(VAULT_AUTOLOCK_KEY); if (saved && ["5", "15", "30"].includes(saved)) setAutoLock(saved); } catch { /* default */ }
    if (id === "files") fetch("/api/storage/settings").then((r) => (r.ok ? r.json() : null)).then((d) => (d?.settings ? setStorage({ thumbnails: d.settings.thumbnails, trashDays: d.settings.trashDays }) : setError("Couldn't load"))).catch(() => setError("Couldn't load"));
  }, [id]);

  const layer = (key: keyof CalendarLayers, title: string, sub: string, icon = Calendar) => (
    <ActionRow icon={icon} title={title} sub={sub} right={<MacToggle checked={layers[key]} aria-label={title} onChange={(on) => { const next = { ...layers, [key]: on }; setLayers(next); writeLayers(next); }} />} />
  );
  async function setThumbnails(on: boolean) {
    if (!storage) return;
    const before = storage;
    setStorage({ ...storage, thumbnails: on });
    const res = await fetch("/api/storage/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ thumbnails: on }) }).catch(() => null);
    if (!res?.ok) { setStorage(before); setError("Couldn't save that. Try again."); }
  }

  if (id === "fitness" && importing) {
    return (
      <SettingsPanel title="Import weigh-ins" onBack={() => setImporting(false)}>
        <div className="px-5 pt-4 sm:px-10"><WeighInCsvImport /></div>
      </SettingsPanel>
    );
  }

  return (
    <SettingsPanel title={label} onBack={onBack}>
      {id === "wealth" && (
        <MacCard title="Accounts">
          <ActionRow icon={Landmark} title="Accounts counted in Wealth" sub="Each Cashflow account's 'Include in Wealth'" href="/budget?tab=accounts" right={chevron} />
          <ActionRow icon={Globe} title="Net worth currency" sub="Set in Region & formats" href="/settings?section=region" right={<span className="text-sm text-muted">{currency}</span>} />
        </MacCard>
      )}
      {id === "calendar" && (
        <>
          <MacCard title="Sync">
            <ActionRow icon={CalendarDays} title="Google Calendar & iPhone" sub="A private link that keeps them up to date, and what it includes" onClick={() => setSyncOpen(true)} right={chevron} />
          </MacCard>
          <MacCard title="Holidays" description="Shown on this device">
            {layer("IN", "India", "Public holidays", Globe)}
            {layer("US", "United States", "Public holidays", Globe)}
            {layer("observances", "Observances", "Festivals and days that aren't holidays", Globe)}
          </MacCard>
          <MacCard title="Week">
            <ActionRow icon={Calendar} title="First day of the week" sub="Set in Region & formats" href="/settings?section=region" right={chevron} />
          </MacCard>
        </>
      )}
      {id === "todo" && (
        <>
          <MacCard title="Lists">
            <ActionRow icon={ListChecks} title="Lists" sub="Rename, reorder or remove them in To-Do" href="/tasks" right={chevron} />
          </MacCard>
          <MacCard title="In Calendar" description="Shown on this device">
            {layer("tasks", "Tasks with a date", "On their days in Calendar", ListChecks)}
            {layer("tasksDone", "Finished tasks too", "Struck through", ListChecks)}
          </MacCard>
          <MacCard title="Alerts">
            <ActionRow icon={Bell} title="Task reminders" sub="Set in Notifications" href="/settings?section=notifications" right={chevron} />
            <ActionRow icon={Download} title="Export as CSV" sub="Tasks, lists and due dates" href="/api/export/csv?module=todo" />
          </MacCard>
        </>
      )}
      {id === "notes" && (
        <MacCard title="Keeping">
          <ActionRow icon={Trash2} title="Recently deleted" sub="Deleted notes stay this long before they go" right={<span className="text-sm text-muted">30 days</span>} />
        </MacCard>
      )}
      {id === "fitness" && (
        <MacCard title="Data">
          <ActionRow icon={Upload} title="Import weigh-ins" sub="A CSV of past weights and body fat" onClick={() => setImporting(true)} right={chevron} />
          <ActionRow icon={Download} title="Export as CSV" sub="Weigh-ins and measurements" href="/api/export/csv?module=fitness" />
        </MacCard>
      )}
      {id === "journey" && (
        <MacCard title="Nothing to set yet">
          <ActionRow icon={Navigation} title="My Journey" sub="Its map and milestones have no settings; the atmosphere switch is on the map itself" />
        </MacCard>
      )}
      {id === "travel" && (
        <MacCard title="In Calendar and export">
          {layer("trips", "Trips with dates", "In Calendar, shown on this device", Plane)}
          <ActionRow icon={Download} title="Export as CSV" sub="Places and trips" href="/api/export/csv?module=travel" />
        </MacCard>
      )}
      {id === "files" && (
        <MacCard title="Storage">
          <ActionRow icon={HardDrive} title="Google Drive" sub="Your files stay in your own Drive; set in Data & Storage" href="/settings?section=data" right={chevron} />
          <ActionRow icon={Images} title="Thumbnails" sub="Small previews for photos and videos"
            right={storage ? <MacToggle checked={storage.thumbnails} onChange={(on) => void setThumbnails(on)} aria-label="Thumbnails" /> : <span className="text-sm text-muted">{error || "Loading…"}</span>} />
          <ActionRow icon={Trash2} title="Trash" sub="Set in Data & Storage" href="/settings?section=data" right={<span className="text-sm text-muted">{storage ? `${storage.trashDays} days` : ""}</span>} />
          {error && storage && <p role="alert" className="px-5 text-sm text-danger sm:px-10">{error}</p>}
        </MacCard>
      )}
      {id === "ids" && (
        <MacCard title="Renewals, alerts and export">
          {layer("ids", "Renewals in Calendar", "Expiry dates as events, shown on this device", Shield)}
          <ActionRow icon={Bell} title="Expiry alerts" sub="Set in Notifications" href="/settings?section=notifications" right={chevron} />
          <ActionRow icon={Download} title="Export as CSV" sub="Documents and expiry dates, without their numbers" href="/api/export/csv?module=ids" />
        </MacCard>
      )}
      {id === "vault" && (
        <>
          <MacCard title="This device">
            <ActionRow icon={Lock} title="Auto-lock" sub="Lock the Vault after this long without use"
              right={<select value={autoLock} onChange={(e) => { setAutoLock(e.target.value); try { localStorage.setItem(VAULT_AUTOLOCK_KEY, e.target.value); } catch { /* not saved */ } }} aria-label="Auto-lock" className={SELECT}>{["5", "15", "30"].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select>} />
          </MacCard>
          <MacCard title="Keys & backup">
            <ActionRow icon={Shield} title="Master password, passkeys, recovery kit" sub="In Vault" href="/vault" right={chevron} />
            <ActionRow icon={Download} title="Export or import a Vault backup" sub="In Vault" href="/vault" right={chevron} />
          </MacCard>
        </>
      )}
      {syncOpen && <SyncSheet onClose={() => setSyncOpen(false)} />}
    </SettingsPanel>
  );
}
