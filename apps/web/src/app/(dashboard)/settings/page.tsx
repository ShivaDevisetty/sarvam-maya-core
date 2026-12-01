"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Bell,
  BellOff,
  Info,
  ChevronRight,
  CircleUserRound,
  Cpu,
  GitFork,
  Globe,
  HardDrive,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Palette,
  ShieldCheck,
  UsersRound,
  CheckCircle2,
  Mail,
  RefreshCw,
  ArrowLeft,
  MoreHorizontal,
  Repeat,
  Smartphone,
  Sparkles,
  Wallet,
} from "@/components/icons/lucide";
import { signOutAndClear } from "@/lib/signOutClean";
import { AppIcon } from "@/components/icons/AppIcon";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCategoryLook } from "@/components/icons/CategoryLookProvider";
import { CATEGORY_PACKS, CATEGORY_SHAPES, SHAPE_LABELS, coverage, selectablePacks, type CategoryLook } from "@/lib/categoryLook";
import { CATEGORY_ICONS } from "@/lib/categoryIconList";
import { Chip } from "@/components/expenses/Chip";
import { CATEGORY_COLORS } from "@/theme/palettes";
import { DASHBOARD_DEFAULTS, videoTitle, type DashboardPrefs, type HomeVideo } from "@/components/mood/prefs";
import { AppearanceControls } from "@/theme/AppearanceControls";
import { NUMBER_FORMATS, formatAmount, formatPercent, type DisplayPrefs } from "@/lib/display";
import { Segmented } from "@/components/ui/Segmented";
import { PhotoPicker } from "@/components/settings/PhotoPicker";
import { BuddyPicker } from "@/components/settings/BuddyPicker";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { ViewPasswordCard } from "@/components/settings/ViewPasswordCard";
import { DataStorage } from "@/components/storage/DataStorage";
import { SystemTelemetry } from "@/components/settings/SystemTelemetry";
import { UsedReposView } from "@/components/UsedReposView";
import {
  ActionRow,
  MacCard,
  MacRow,
  MacToggle,
  MacField,
  MacSelect,
  MacSaveButton,
  SettingsPanel,
} from "@/components/settings/MacControls";
import { SidebarEditor } from "@/components/settings/SidebarEditor";
import { ModulesPanel, isModuleId } from "@/components/settings/ModulesPanel";
import { AboutPanel } from "@/components/settings/AboutPanel";
import { ContactPanel } from "@/components/settings/ContactPanel";
import { HelpGuides, MembershipPanel, PlannedPanel } from "@/components/settings/InfoPanels";
import { SyncBackupPanel } from "@/components/settings/SyncBackupPanel";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import { replacedSection } from "@/lib/settingsLinks";
import { showLocalNotification, subscribeToPush } from "@/lib/pushClient";
import { REMINDER_HOURS } from "@/lib/txReminder";
import { dateLocale, hour12, percent } from "@/lib/displayState";

type SettingsData = {
  profile: Profile;
  notifications: NotificationPreference[];
  activity: Activity[];
  users: Account[];
  notificationModules: string[];
};

type Profile = {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  profilePhotoUrl: string | null;
  buddyOutfit: string | null;
  nickname: string | null;
  role: "ADMIN" | "MEMBER";
  country: string | null;
  timezone: string;
  currency: string;
  dateFormat: string;
  timeFormat: string;
  theme: string;
  palette: string;
  accentColor: string | null;
  language: string;
  createdAt: string;
  updatedAt: string;
  txReminder: boolean;
  txReminderMode: string;
  txReminderHour: number;
  autoPay: boolean;
  autoPayRepeating: boolean;
  autoPaySubscriptions: boolean;
  autoPayOneOff: boolean;
  autoPayDate: string;
  autoPayAccountId: string | null;
  autoPaySince: string | null;
  notifyIdExpiry: boolean;
  notifyTaskReminders: boolean;
};

type NotificationPreference = {
  module: string;
  enabled: boolean;
  timingHours: number;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
};

type Activity = { id: string; action: string; summary: string; createdAt: string };
type Account = { id: string; name: string; email: string; role: string; createdAt: string };
type Section =
  | "account"
  | "security"
  | "notifications"
  | "appearance"
  | "region"
  | "home"
  | "modules"
  | "data"
  | "sync"
  | "admin"
  | "telemetry"
  | "about"
  | "contact"
  | "credits"
  | "membership"
  | "planned"
  | "additional"
  | "automation";

// Settings (redesigned 2026-11-29, docs/settings-redesign): one landing (the profile summary, then grouped rows), and
// each destination replaces it with its own panel and a visible way back. One row per destination: Help & Support,
// Automation & Shortcuts, Home & Sidebar, Modules and About & Legal live inside More ("additional": ?section=more is
// an old bookmark that opens Modules › Cashflow, lib/settingsLinks.ts). `parent`: where Back goes (none: the landing).
// `find`: the settings inside, so "Search settings" finds the panel that holds one.
type Destination = { id: Section; group?: string; label: string; icon: typeof CircleUserRound; parent?: Section; find: string };
const sections: Destination[] = [
  { id: "account", label: "Edit profile", icon: CircleUserRound, find: "profile name nickname email phone photo avatar buddy account role" },
  { id: "appearance", group: "Preferences", label: "Appearance", icon: Palette, find: "theme dark light system accent colour color palette material icons contrast animations motion number animation compact headers category icons shapes packs" },
  { id: "notifications", group: "Preferences", label: "Notifications", icon: Bell, find: "push alerts this device cashflow transaction reminder upcoming bills subscriptions my ids expiry to-do task reminders" },
  { id: "region", group: "Preferences", label: "Region & Formats", icon: Globe, find: "country region timezone currency date time format number short numbers percentage week first day" },
  { id: "security", group: "Account and data", label: "Privacy & Security", icon: ShieldCheck, find: "password view password sign out everywhere devices sessions vault passkeys recovery privacy" },
  { id: "data", group: "Account and data", label: "Data & Storage", icon: HardDrive, find: "google drive files storage uploads trash cleanup csv audit space" },
  { id: "sync", group: "Account and data", label: "Sync & Backup", icon: RefreshCw, find: "backup back up drive export import zip archive restore calendar sync feed" },
  { id: "additional", group: "Additional settings", label: "More", icon: MoreHorizontal, find: "more help support automation shortcuts home sidebar modules membership planned features about legal" },
  { id: "admin", group: "Administration", label: "Members & Access", icon: UsersRound, find: "users members invites accounts administrator activity audit access" },
  { id: "telemetry", group: "Administration", label: "System Telemetry", icon: Cpu, find: "errors logs database neon tables scheduled jobs cron auto pay reminders" },
  { id: "contact", parent: "additional", label: "Help & Support", icon: Mail, find: "contact us message support help feedback question problem bug report suggest feature guides getting started faq answers what's new" },
  { id: "automation", parent: "additional", label: "Automation & Shortcuts", icon: Repeat, find: "auto pay repeating recurring quick expense shortcut long-press launcher" },
  { id: "home", parent: "additional", label: "Home & Sidebar", icon: Home, find: "home layout widgets video motion info bar mascot sidebar order names size" },
  { id: "modules", parent: "additional", label: "Modules", icon: LayoutDashboard, find: "cashflow bill splitter auto pay statement import sample data accounts categories wealth calendar sync google iphone holidays to-do lists notes fitness weigh-in journey travel files ids vault" },
  { id: "membership", parent: "additional", label: "Membership", icon: CheckCircle2, find: "membership plan free plus billing price upgrade subscription invoices payment" },
  { id: "planned", parent: "additional", label: "Planned Features", icon: Sparkles, find: "planned features future ideas roadmap widgets languages two-step sign-in" },
  { id: "about", parent: "additional", label: "About & Legal", icon: Info, find: "about sarvix core app details version development team graphics major tools release legal" },
  { id: "credits", parent: "about", label: "Credits and licences", icon: GitFork, find: "open source libraries repos licences licenses freepik artwork notices legal" },
];
const LANDING_GROUPS = ["Preferences", "Account and data", "Additional settings", "Administration"];
const isSection = (id: string | null): id is Section => sections.some((item) => item.id === id);

export default function SettingsPage() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [find, setFind] = useState("");
  const [modulesKey, setModulesKey] = useState(0); // choosing Modules again goes back to its list
  const router = useRouter();
  const searchParams = useSearchParams();
  // The URL decides what shows: no ?section= is the landing. Profile opens only on Edit profile or its own link.
  const requested = searchParams.get("section");
  const section: Section | null = isSection(requested) ? requested : null;

  // An old link (Preferences, More, Budget tools, Sarvix's sections) opens what replaced it (lib/settingsLinks.ts).
  useEffect(() => {
    const moved = replacedSection(searchParams.get("section"), searchParams.get("page"));
    if (moved) router.replace(`/settings?section=${moved.section}${moved.module ? `&module=${moved.module}` : ""}`, { scroll: false });
  }, [searchParams, router]);

  // The row that was pressed is gone once its panel shows: focus goes to the panel's back link.
  const backRef = useRef<HTMLAnchorElement>(null);
  const shown = useRef(section);
  useEffect(() => {
    if (shown.current !== section) backRef.current?.focus({ preventScroll: true });
    shown.current = section;
  }, [section]);

  // Back on the landing: the scroll position and the row it left from, when it can.
  const [leftFrom, setLeftFrom] = useState<{ y: number; id: Section } | null>(null);
  useEffect(() => {
    if (section !== null || !leftFrom) return;
    window.scrollTo(0, leftFrom.y);
    document.querySelector<HTMLElement>(`[data-settings-row="${leftFrom.id}"]`)?.focus({ preventScroll: true });
    setLeftFrom(null);
  }, [section, leftFrom]);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  useEffect(() => setMessage(null), [section]); // a saved message belongs to the panel it was saved on

  // A failed first load says so and offers a retry, instead of loading for ever.
  const [loadError, setLoadError] = useState(false);
  async function load() {
    const response = await fetch("/api/settings").catch(() => null);
    if (response?.ok) {
      const next = await response.json();
      setData(next);
      setLoadError(false);
    } else setLoadError(true);
  }

  useEffect(() => {
    load();
  }, []);

  async function save(payload: Record<string, unknown>) {
    setSaving(true);
    setMessage(null);
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    setSaving(false);
    if (!response?.ok) {
      setMessage({ text: result?.error || (response ? "Could not save settings" : "No connection. Nothing was saved: try again."), ok: false });
      return;
    }
    setMessage({ text: "Settings saved", ok: true });
    await load();
    router.refresh();
  }

  if (!data && loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-8 text-center text-sm">
        <p role="alert">Settings couldn&apos;t be loaded. Check your connection and try again.</p>
        <button type="button" onClick={() => void load()} className="rounded-full bg-accent px-5 py-2.5 font-semibold text-on-accent">Try again</button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-sm text-muted">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface/80 px-6 py-4 shadow-sm backdrop-blur-md">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <span>Loading settings...</span>
        </div>
      </div>
    );
  }

  // Administration stays out of a member's HTML; a member's link to it shows the landing.
  const visibleSections = data.profile.role === "ADMIN" ? sections : sections.filter((item) => item.group !== "Administration");
  const current = section ? visibleSections.find((item) => item.id === section) ?? null : null;
  const byId = (id: Section) => sections.find((item) => item.id === id)!;
  const pathOf = (item: Destination): string => (item.parent ? `${pathOf(byId(item.parent))} › ${item.label}` : item.label);
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const results = words.length ? visibleSections.filter((item) => words.every((w) => `${item.label} ${item.find}`.toLowerCase().includes(w))) : [];
  const open = (id: Section) => {
    if (!current) setLeftFrom({ y: window.scrollY, id });
    if (id === "modules") setModulesKey((k) => k + 1);
    router.push(`/settings?section=${id}`);
  };
  const parent = current?.parent ? byId(current.parent) : null;
  const back = parent ? { href: `/settings?section=${parent.id}`, label: `Back to ${parent.label}` } : { href: "/settings", label: "Back to Settings" };
  const roleLabel = data.profile.role === "ADMIN" ? "Administrator" : "Member";
  const displayName = data.profile.name || "Administrator";
  const avatar = (size: string, text: string) => data.profile.profilePhotoUrl ? (
    <FramedPhoto url={data.profile.profilePhotoUrl} className={`${size} shrink-0 rounded-full`} />
  ) : (
    <span className={`grid ${size} shrink-0 place-items-center rounded-full bg-accent ${text} font-semibold text-on-accent`}>{displayName.charAt(0).toUpperCase()}</span>
  );
  const row = (item: Destination, sub?: string) => (
    <button key={item.id} type="button" data-settings-row={item.id} onClick={() => open(item.id)}
      className="flex min-h-[52px] w-full items-center gap-4 px-4 py-3 text-left text-[15px] text-fg hover:bg-sb-hover focus-visible:bg-sb-hover [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line">
      <item.icon size={22} className="shrink-0 text-secondary" />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{item.label}</span>
        {sub && <span className="block truncate text-xs text-muted">{sub}</span>}
      </span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0 opacity-60" />
    </button>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="relative min-h-screen"
    >
      <PageHeader title="Settings" />
      {!current ? (
        // The landing: the profile once, search, then one row per destination in its group, and sign out.
        <div className="relative mx-auto flex max-w-2xl flex-col gap-5 p-5 sm:p-8">
          <section aria-label="Profile" className="flex flex-wrap items-center gap-4 rounded-card bg-surface p-4 shadow-card">
            {avatar("h-14 w-14", "text-xl")}
            <span className="min-w-0 flex-[1_1_12rem]">
              <span className="line-clamp-2 break-words text-lg font-semibold" title={displayName}>{displayName}</span>
              <span className="line-clamp-2 break-all text-sm text-muted" title={data.profile.email}>{data.profile.email}</span>
              <span className="block text-xs text-muted">{roleLabel}</span>
            </span>
            <button type="button" data-settings-row="account" onClick={() => open("account")} className="shrink-0 rounded-full bg-container px-4 py-2 text-sm font-semibold text-on-container">Edit profile</button>
          </section>

          <label className="relative flex items-center">
            <span className="pointer-events-none absolute left-4 text-muted"><AppIcon name="search" size={16} /></span>
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search settings" aria-label="Search settings"
              className="h-11 w-full rounded-full bg-surface pl-11 pr-4 text-sm text-fg shadow-card outline-none focus:ring-2 focus:ring-accent" />
          </label>

          {words.length ? (
            <nav aria-label="Search results" className="overflow-hidden rounded-card bg-surface shadow-card">
              {results.length ? results.map((item) => row(item, item.parent ? pathOf(byId(item.parent)) : undefined))
                : <p className="px-4 py-3 text-sm text-muted">No setting matches &ldquo;{find.trim()}&rdquo;.</p>}
            </nav>
          ) : (
            <nav aria-label="Settings sections" className="flex flex-col gap-5">
              {LANDING_GROUPS.map((group) => {
                const rows = visibleSections.filter((item) => item.group === group);
                if (!rows.length) return null;
                return (
                  <div key={group}>
                    <h2 className="px-4 pb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted">{group}</h2>
                    <div className="overflow-hidden rounded-card bg-surface shadow-card">{rows.map((item) => row(item))}</div>
                  </div>
                );
              })}
            </nav>
          )}

          <button type="button" onClick={() => signOutAndClear()}
            className="flex min-h-[52px] w-full items-center gap-4 rounded-card bg-surface px-4 py-3 text-left text-[15px] text-danger shadow-card hover:bg-danger/10">
            <LogOut size={22} />
            <span>Sign out</span>
          </button>
        </div>
      ) : (
        // A destination replaces the landing, with a visible way back (the browser's and the phone's back work too).
        <motion.div key={current.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="relative mx-auto min-w-0 max-w-4xl p-5 sm:p-8">
          <Link ref={backRef} href={back.href} scroll={false} className="mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-fg hover:bg-surface-muted">
            <ArrowLeft size={18} aria-hidden="true" /> {back.label}
          </Link>
          {message && (
            <div
              role="status"
              className={`mb-6 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium shadow-sm ${
                message.ok
                  ? "border-success/30 bg-success/10 text-success"
                  : "border-danger/30 bg-danger/10 text-danger"
              }`}
            >
              <CheckCircle2 size={16} />
              <span>{message.text}</span>
            </div>
          )}

          {current.id === "account" && <SettingsPanel title="Edit profile"><AccountPanel profile={data.profile} onSave={save} saving={saving} /></SettingsPanel>}
          {current.id === "security" && <SettingsPanel title="Privacy & Security"><SecurityPanel profile={data.profile} /></SettingsPanel>}
          {current.id === "notifications" && (
            <SettingsPanel title="Notifications"><NotificationsPanel data={data} onSave={save} saving={saving} /></SettingsPanel>
          )}
          {current.id === "appearance" && (
            <SettingsPanel title="Appearance">
              <AppearancePanel profile={data.profile} />
              <CategoryIconsPanel />
              <AccessibilityPanel />
            </SettingsPanel>
          )}
          {current.id === "region" && (
            <SettingsPanel title="Region & Formats">
              <RegionPanel profile={data.profile} onSave={save} saving={saving} />
              <FormattingPanel />
            </SettingsPanel>
          )}
          {current.id === "additional" && (
            <SettingsPanel title="More">
              <MacCard>
                {visibleSections.filter((item) => item.parent === "additional").map((item) => (
                  <ActionRow key={item.id} icon={item.icon} title={item.label} sub={MORE_SUBTITLES[item.id]} onClick={() => open(item.id)} right={<ChevronRight size={22} className="shrink-0 text-fg/60" />} />
                ))}
              </MacCard>
            </SettingsPanel>
          )}
          {current.id === "automation" && <SettingsPanel title="Automation & Shortcuts"><AutomationPanel /></SettingsPanel>}
          {current.id === "home" && (
            <SettingsPanel title="Home & Sidebar">
              <MacCard title="Layout">
                <ActionRow icon={LayoutDashboard} title="Home layout" sub="Move, resize and hide widgets with Customize on Home" href="/dashboard" right={<ChevronRight size={22} className="shrink-0 text-fg/60" />} />
              </MacCard>
              <DashboardPrefsPanel />
              <SidebarEditor />
            </SettingsPanel>
          )}
          {current.id === "modules" && (
            <ModulesPanel key={modulesKey} autoPay={data.profile} currency={data.profile.currency} onSaved={() => void load()}
              initial={modulesKey === 0 && isModuleId(searchParams.get("module")) ? (searchParams.get("module") as Parameters<typeof ModulesPanel>[0]["initial"]) : null} />
          )}
          {current.id === "data" && <SettingsPanel title="Data & Storage"><DataStorage /></SettingsPanel>}
          {current.id === "sync" && <SettingsPanel title="Sync & Backup"><SyncBackupPanel /></SettingsPanel>}
          {current.id === "admin" && <SettingsPanel title="Members & Access"><AdminPanel data={data} /></SettingsPanel>}
          {current.id === "telemetry" && <SettingsPanel title="System Telemetry"><div className="px-5 pt-4 sm:px-10"><SystemTelemetry /></div></SettingsPanel>}
          {current.id === "about" && (
            <SettingsPanel title="About & Legal">
              <div className="px-5 pt-4 sm:px-10"><AboutPanel /></div>
              <MacCard title="Legal">
                <ActionRow icon={GitFork} title="Credits and licences" sub="Open-source libraries, artwork and their licences" onClick={() => open("credits")} right={<ChevronRight size={22} className="shrink-0 text-fg/60" />} />
              </MacCard>
            </SettingsPanel>
          )}
          {current.id === "contact" && <SettingsPanel title="Help & Support"><div className="px-5 pt-4 sm:px-10"><ContactPanel name={data.profile.name} email={data.profile.email} /></div><HelpGuides admin={data.profile.role === "ADMIN"} /></SettingsPanel>}
          {current.id === "membership" && <SettingsPanel title="Membership"><MembershipPanel /></SettingsPanel>}
          {current.id === "planned" && <SettingsPanel title="Planned Features"><PlannedPanel /></SettingsPanel>}
          {current.id === "credits" && <SettingsPanel title="Credits and licences"><div className="px-5 pt-4 sm:px-10"><UsedReposView /></div></SettingsPanel>}
        </motion.div>
      )}
    </motion.div>
  );
}

// More's rows, one line each under the name.
const MORE_SUBTITLES: Partial<Record<Section, string>> = {
  contact: "Guides, answers, what's new, and a way to reach us",
  automation: "Auto Pay, repeating entries and Quick Expense",
  home: "Home widgets and the sidebar",
  modules: "Settings for each module, Cashflow included",
  membership: "Your plan",
  planned: "Ideas that may come later",
  about: "Version, credits and licences",
};

// Automation & Shortcuts: links to the controls that already own each automation; nothing is set here.
function AutomationPanel() {
  const go = <ChevronRight size={22} className="shrink-0 text-fg/60" />;
  return (
    <>
      <MacCard title="Automation">
        <ActionRow icon={Wallet} title="Auto Pay" sub="Records due bills and subscriptions each morning: Modules › Cashflow" href="/settings?section=modules&module=cashflow" right={go} />
        <ActionRow icon={Repeat} title="Repeating transactions" sub="A label on a transaction in Cashflow; it isn't added again for you" href="/budget?tab=transactions" right={go} />
      </MacCard>
      <MacCard title="Shortcuts">
        <ActionRow icon={Sparkles} title="Quick Expense" sub="Log money spent in a few taps" href="/budget?action=quick" right={go} />
        <ActionRow icon={Smartphone} title="On your phone" sub="Android: long-press the installed app's icon, then Quick expense. iPhone's installed app has no shortcuts." />
      </MacCard>
    </>
  );
}

const SELECT =
  "rounded-[15px] bg-surface-muted px-4 py-3 text-sm text-fg outline-none transition focus:ring-2 focus:ring-accent";

// How every page shows numbers and motion (lib/display.ts): each change saves at once, then the page
// refreshes so every module and Budget pick it up. If the save fails the previous setting is put back.
function useDisplaySettings() {
  const router = useRouter();
  const [prefs, setPrefs] = useState<DisplayPrefs | null>(null);
  const [status, setStatus] = useState("");
  useEffect(() => {
    fetch("/api/preferences/display").then((r) => (r.ok ? r.json() : null)).then((p) => p && setPrefs(p)).catch(() => setStatus("Could not load these settings."));
  }, []);
  async function change(patch: Partial<DisplayPrefs>) {
    if (!prefs) return;
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    setStatus("Saving...");
    const res = await fetch("/api/preferences/display", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }).catch(() => null);
    if (res?.ok) {
      setPrefs(await res.json());
      setStatus("Saved");
      router.refresh();
    } else {
      setPrefs(previous);
      setStatus("Could not save. Your previous setting is back.");
    }
  }
  return { prefs, status, change };
}

const FIRST_DAYS: [DisplayPrefs["firstDay"], string][] = [[-1, "Follow the date format"], [0, "Sunday"], [1, "Monday"], [6, "Saturday"]];

// Sarvix's Formatting settings, for the whole app: amounts, short totals, percentages and weeks.
function FormattingPanel() {
  const { prefs, status, change } = useDisplaySettings();
  if (!prefs) return null;
  return (
    <MacCard title="Formatting" description="How every page writes amounts, percentages and weeks. Budget follows it too.">
      <MacRow label="Number format" sub={`For example ${formatAmount(123456.5, "$", prefs, { currency: "USD" })}`}>
        <select value={prefs.numberFormat} onChange={(e) => change({ numberFormat: e.target.value as DisplayPrefs["numberFormat"] })} aria-label="Number format" className={SELECT}>
          {NUMBER_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.id === "auto" ? "Follow the currency (₹1,00,000.00 · $100,000.00)" : f.id}</option>)}
        </select>
      </MacRow>
      <MacRow label="Short numbers" sub={`Large totals as ${formatAmount(65700, "$", { ...prefs, shortNumbers: true }, { short: true })}`}>
        <MacToggle checked={prefs.shortNumbers} onChange={(checked) => change({ shortNumbers: checked })} aria-label="Short numbers" />
      </MacRow>
      <MacRow label="Percentage decimals" sub={`For example ${formatPercent(0.1234, prefs)}`}>
        <select value={prefs.percentDecimals} onChange={(e) => change({ percentDecimals: Number(e.target.value) as DisplayPrefs["percentDecimals"] })} aria-label="Percentage decimals" className={SELECT}>
          {[0, 1, 2].map((n) => <option key={n} value={n}>{formatPercent(0.1234, { ...prefs, percentDecimals: n as DisplayPrefs["percentDecimals"] })}</option>)}
        </select>
      </MacRow>
      <MacRow label="First day of the week" sub="Calendar, its small months and Budget">
        <select value={prefs.firstDay} onChange={(e) => change({ firstDay: Number(e.target.value) as DisplayPrefs["firstDay"] })} aria-label="First day of the week" className={SELECT}>
          {FIRST_DAYS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </MacRow>
      {status && <div className="bg-surface-muted/30 px-4 py-2 text-right text-xs text-accent">{status}</div>}
    </MacCard>
  );
}

// Sarvix's style settings that change how the whole app looks and moves.
function AccessibilityPanel() {
  const { prefs, status, change } = useDisplaySettings();
  if (!prefs) return null;
  return (
    <MacCard title="Accessibility & motion" description="Applies on every page and in Cashflow.">
      <MacRow label="Increase text contrast" sub="Darker grey and secondary text">
        <MacToggle checked={prefs.contrast} onChange={(checked) => change({ contrast: checked })} aria-label="Increase text contrast" />
      </MacRow>
      <MacRow label="Animations" sub="Minimal keeps fades only; Off stops all movement">
        <Segmented<DisplayPrefs["animations"]> label="Animations" value={prefs.animations} onChange={(animations) => change({ animations })}
          options={[{ value: "all", label: "All" }, { value: "minimal", label: "Minimal" }, { value: "off", label: "Off" }]} />
      </MacRow>
      <MacRow label="Number animation" sub="Totals count up when they appear">
        <MacToggle checked={prefs.countUp} onChange={(checked) => change({ countUp: checked })} aria-label="Number animation" />
      </MacRow>
      <MacRow label="Compact page headers" sub="A small title bar instead of the big title">
        <MacToggle checked={prefs.compactHeader} onChange={(checked) => change({ compactHeader: checked })} aria-label="Compact page headers" />
      </MacRow>
      {status && <div className="bg-surface-muted/30 px-4 py-2 text-right text-xs text-accent">{status}</div>}
    </MacCard>
  );
}

// Home page: which Files › Videos video plays, motion and the info bar.
function DashboardPrefsPanel() {
  const [prefs, setPrefs] = useState<DashboardPrefs | null>(null);
  const [videos, setVideos] = useState<HomeVideo[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    fetch("/api/preferences/dashboard")
      .then((r) => (r.ok ? r.json() : DASHBOARD_DEFAULTS))
      .then(setPrefs)
      .catch(() => setPrefs(DASHBOARD_DEFAULTS));
    fetch("/api/files?category=VIDEO")
      .then((r) => (r.ok ? r.json() : []))
      .then((files: { id: string; fileName: string; hidden: boolean }[]) => setVideos(files.filter((f) => !f.hidden).map((f) => ({ id: f.id, title: videoTitle(f.fileName) }))))
      .catch(() => setVideos([]));
  }, []);

  async function change(patch: Partial<DashboardPrefs>) {
    setPrefs((p) => (p ? { ...p, ...patch } : p));
    setStatus("Saving...");
    const r = await fetch("/api/preferences/dashboard", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (r?.ok) {
      setPrefs(await r.json());
      setStatus("Saved");
    } else {
      setStatus("Could not save. Check your connection.");
    }
  }

  if (!prefs) {
    return (
      <MacCard title="Home page video" description="Which of your videos plays on the Home page.">
        <div className="p-4 text-xs text-muted">Loading preferences...</div>
      </MacCard>
    );
  }

  return (
    <MacCard
      title="Home page video"
      description="Your Files › Videos play full screen on the video Home, under the clock and info bar."
    >
      <MacRow
        label="Default video"
        sub={videos.length ? <>Plays on the video Home, where you can also switch it. <Link href="/dashboard?video=1" className="font-semibold text-accent">Open it</Link></> : "Upload a video to Files › Videos to use it here."}
      >
        <select
          value={videos.some((v) => v.id === prefs.mood) ? prefs.mood : videos[0]?.id ?? ""}
          onChange={(e) => change({ mood: e.target.value })}
          aria-label="Default video"
          className={SELECT}
          disabled={!videos.length}
        >
          {videos.length ? videos.map((v) => <option key={v.id} value={v.id}>{v.title}</option>) : <option value="">No videos yet</option>}
        </select>
      </MacRow>

      <MacRow
        label="Motion effects"
        sub="Full plays the video by itself. Reduced starts it paused."
      >
        <select
          value={prefs.motion}
          onChange={(e) => change({ motion: e.target.value as DashboardPrefs["motion"] })}
          aria-label="Motion effects"
          className={SELECT}
        >
          <option value="full">Full (autoplay)</option>
          <option value="reduced">Reduced (start paused)</option>
        </select>
      </MacRow>

      <MacRow
        label="Show home info bar"
        sub="Displays clock, remaining days, reminders and quick savings on wallpaper."
      >
        <MacToggle
          checked={prefs.bar}
          onChange={(checked) => change({ bar: checked })}
          aria-label="Show home info bar"
        />
      </MacRow>

      <MacRow
        label="Mascot (trial)"
        sub="Drift, a 3D cloud, at the bottom left. Hidden when Animations is off."
      >
        <MacToggle
          checked={prefs.mascot}
          onChange={(checked) => change({ mascot: checked })}
          aria-label="Mascot (trial)"
        />
      </MacRow>

      {status && (
        <div className="bg-surface-muted/30 px-4 py-2 text-right text-xs text-accent">
          {status}
        </div>
      )}
    </MacCard>
  );
}

// Settings › Appearance › Category icons (lib/categoryLook.ts): the artwork pack and the background shape behind the
// pictures beside categories and accounts. Interface icons (buttons, menus, this page) are always Two-colour.
const CATEGORY_ICON_LIST = CATEGORY_ICONS.map(([name]) => name);
const PREVIEW_CATEGORIES: [label: string, picture: string][] = [
  ["Dining", "fast-food"], ["Groceries", "groceries"], ["Shopping", "shopping"], ["Transport", "car"],
  ["Housing", "house"], ["Entertainment", "popcorn"], ["Health", "heart"], ["Travel", "plane"],
  ["Education", "school-backpack"], ["Utilities", "bills"], ["Income", "money"], ["Savings", "piggy-bank"],
];

function CategoryIconsPanel() {
  const look = useCategoryLook();
  const [status, setStatus] = useState("");
  const installed = selectablePacks();

  async function save(patch: Partial<CategoryLook>) {
    const previous = { pack: look.pack, shape: look.shape };
    look.setLook({ ...previous, ...patch });
    setStatus("Saving...");
    const response = await fetch("/api/preferences/category-icons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (response?.ok) setStatus("Saved");
    else { look.setLook(previous); setStatus("Couldn't save. Kept your previous choice."); }
  }

  const families = [...new Set(installed.map((p) => p.family))];
  const current = installed.find((p) => p.id === (look.pack ?? "classic")) ?? installed[0];
  return (
    <MacCard title="Category icons" description="The pictures beside categories and accounts in Cashflow, budgets and charts. Buttons and menus keep the Two-colour icons.">
      <MacRow label="Artwork pack" sub={`${current.name}: ${current.attribution}. ${current.id === "classic" ? "Every category has a picture." : `Draws ${percent(coverage(current, CATEGORY_ICON_LIST) / 100)} of categories; the rest keep their Classic picture.`}`}>
        <select value={current.id} onChange={(event) => save({ pack: event.target.value === "classic" ? null : event.target.value })} aria-label="Artwork pack" className={SELECT}>
          {families.map((family) => (
            <optgroup key={family} label={family}>
              {installed.filter((p) => p.family === family).map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.provider}, {percent(coverage(p, CATEGORY_ICON_LIST) / 100)})</option>
              ))}
            </optgroup>
          ))}
        </select>
      </MacRow>
      <details className="border-t border-line px-4 py-3 text-sm">
        <summary className="cursor-pointer font-semibold">Packs waiting to be downloaded ({CATEGORY_PACKS.filter((p) => p.status === "manual").length})</summary>
        <ul className="mt-2 space-y-1.5">
          {CATEGORY_PACKS.filter((p) => p.status === "manual").map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-2">
              <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="text-accent underline-offset-2 hover:underline">{p.name}</a>
              <span className="text-muted">{p.provider} · {p.family}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Each needs a download from your own account; see docs/category-icon-packs.md.</p>
      </details>
      <MacRow label="Background shape" sub={look.shape ? SHAPE_LABELS[look.shape] : "Not chosen: rounded squares, circles in lists"}>
        <div role="group" aria-label="Background shape" className="flex flex-wrap gap-2">
          {CATEGORY_SHAPES.map((shape) => (
            <button key={shape} type="button" aria-pressed={look.shape === shape} aria-label={SHAPE_LABELS[shape]} title={SHAPE_LABELS[shape]}
              onClick={() => save({ shape })}
              className={`grid h-12 w-12 place-items-center rounded-xl ${look.shape === shape ? "bg-container ring-2 ring-accent" : "bg-surface-muted hover:bg-surface-strong"}`}>
              <Chip icon="groceries" color={CATEGORY_COLORS[3]} size={34} shape={shape} />
            </button>
          ))}
        </div>
      </MacRow>
      <div className="border-t border-line p-4">
        <p className="mb-2 text-xs font-medium text-muted">Preview <span role="status" aria-live="polite" className="text-accent">{status && `· ${status}`}</span></p>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {PREVIEW_CATEGORIES.map(([label, picture], i) => (
            <li key={label} className="flex flex-col items-center gap-1.5 text-center">
              <Chip icon={picture} color={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} size={44} />
              <span className="text-xs">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </MacCard>
  );
}

// Account Panel
function AccountPanel({
  profile,
  onSave,
  saving,
}: {
  profile: Profile;
  onSave: (payload: Record<string, unknown>) => void;
  saving: boolean;
}) {
  return (
    <form
      action={(form) =>
        onSave({
          name: form.get("name"),
          nickname: form.get("nickname"),
          phoneNumber: form.get("phoneNumber"),
          profilePhotoUrl: form.get("profilePhotoUrl"),
        })
      }
      className="space-y-6"
    >
      <MacCard
        title="Account"
        description="Your name and contact details."
      >
        <div className="grid gap-3.5 p-4 sm:grid-cols-2">
          <MacField label="Full name" name="name" defaultValue={profile.name} />
          <MacField
            label="Display name / nickname"
            name="nickname"
            defaultValue={profile.nickname || ""}
          />
          <MacField label="Email" name="email" defaultValue={profile.email} disabled />
          <MacField
            label="Phone number"
            name="phoneNumber"
            defaultValue={profile.phoneNumber || ""}
          />
        </div>
      </MacCard>

      <MacCard
        title="Photo"
        description="Your photo in the top bar, and in the menu on phones."
      >
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <PhotoPicker
            name="profilePhotoUrl"
            label="Profile photo"
            shownWhere="Shown in the top bar and the phone menu"
            defaultValue={profile.profilePhotoUrl || ""}
            initial={(profile.name || "?").charAt(0).toUpperCase()}
          />
        </div>
      </MacCard>

      <p className="px-5 pt-2 text-[13px] text-muted sm:px-10">
        {profile.role === "ADMIN" ? "Administrator" : "Member"} · account created {formatDate(profile.createdAt)}
      </p>

      <div className="flex justify-end px-5 sm:px-10">
        <MacSaveButton saving={saving} label="Save" />
      </div>

      <MacCard title="Buddy" description="The character beside your name on phones.">
        <div className="px-5 sm:px-10"><BuddyPicker initial={profile.buddyOutfit ?? null} /></div>
      </MacCard>
    </form>
  );
}

// Region & formats › Region: country, time zone, currency, date and time formats.
function RegionPanel({
  profile,
  onSave,
  saving,
}: {
  profile: Profile;
  onSave: (payload: Record<string, unknown>) => void;
  saving: boolean;
}) {
  return (
    <form
      action={(form) =>
        onSave({
          country: form.get("country"),
          timezone: form.get("timezone"),
          currency: form.get("currency"),
          dateFormat: form.get("dateFormat"),
          timeFormat: form.get("timeFormat"),
        })
      }
      className="space-y-6"
    >
      <MacCard
        title="Region"
        description="Your primary currency opens Cashflow and Wealth; the date and time formats apply on every page."
      >
        <div className="grid gap-3.5 px-5 py-2 sm:grid-cols-2 sm:px-10">
          <MacField
            label="Country / region"
            name="country"
            defaultValue={profile.country || ""}
            placeholder="India"
          />
          <MacSelect
            label="Timezone"
            name="timezone"
            value={profile.timezone}
            options={[
              "Asia/Kolkata",
              "UTC",
              "America/New_York",
              "Europe/London",
              "Asia/Singapore",
            ]}
          />
          <MacSelect
            label="Primary currency"
            name="currency"
            value={profile.currency}
            options={["INR", "USD", "EUR", "GBP", "AUD"]}
          />
          <MacSelect
            label="Date format"
            name="dateFormat"
            value={profile.dateFormat}
            options={["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]}
          />
          <MacSelect
            label="Time format"
            name="timeFormat"
            value={profile.timeFormat}
            options={["24h", "12h"]}
          />
        </div>
      </MacCard>

      <div className="flex justify-end px-5 sm:px-10">
        <MacSaveButton saving={saving} label="Save" />
      </div>
    </form>
  );
}

// Notifications Panel
function NotificationsPanel({
  data,
  onSave,
  saving,
}: {
  data: SettingsData;
  onSave: (payload: Record<string, unknown>) => void;
  saving: boolean;
}) {
  const [desktopAlerts, setDesktopAlerts] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | null>(null); // null until read after mount

  useEffect(() => {
    if (typeof window !== "undefined") {
      setDesktopAlerts(localStorage.getItem("smc_desktop_notifications_enabled") === "true");
      setPermission("Notification" in window ? Notification.permission : "default");
    }
  }, []);

  const toggleDesktopAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      alert("Browser push notifications are not supported in this browser.");
      return;
    }

    if (Notification.permission === "granted") {
      const next = !desktopAlerts;
      setDesktopAlerts(next);
      localStorage.setItem("smc_desktop_notifications_enabled", String(next));
    } else if (Notification.permission !== "denied") {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        setDesktopAlerts(true);
        localStorage.setItem("smc_desktop_notifications_enabled", "true");
        void showLocalNotification("Desktop Push Alerts Enabled", {
          body: "Sarvix will alert you when billing renewals or budget limits trigger.",
          icon: "/icons/apple-touch-icon.png",
        });
      }
    } else {
      alert("Notification permissions are blocked in your browser settings.");
    }
  };

  const values = data.notificationModules.map(
    (module) =>
      data.notifications.find((item) => item.module === module) || {
        module,
        enabled: true,
        timingHours: 24,
        quietHoursStart: "22:00",
        quietHoursEnd: "07:00",
      }
  );

  // Cashflow reminders (lib/txReminder.ts). Upcoming Transactions is the Bills
  // module's switch, so the two stay in step.
  const [reminder, setReminder] = useState(data.profile.txReminder);
  const [reminderMode, setReminderMode] = useState(data.profile.txReminderMode);
  const [reminderHour, setReminderHour] = useState(data.profile.txReminderHour);
  const bills = values.find((item) => item.module === "BILLS");
  const [upcoming, setUpcoming] = useState(bills?.enabled ?? true);
  // The other modules' alerts (2026-11-20): My IDs a week before a document expires, To-Do at a task's reminder time.
  const [idExpiry, setIdExpiry] = useState(data.profile.notifyIdExpiry);
  const [taskReminders, setTaskReminders] = useState(data.profile.notifyTaskReminders);

  // The server sends reminders and bill alerts only to browsers registered for push (lib/pushClient.ts), so the banner
  // and turning the reminder on register this one; the browser asks first if it hasn't been allowed yet.
  const registerForAlerts = async (explain: boolean) => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      if (explain) alert("This browser can't show notifications. On an iPhone, add Sarvix to the Home Screen and open it from there.");
      return;
    }
    if (Notification.permission === "denied") {
      if (explain) alert("Notification permissions are blocked in your browser settings.");
      return;
    }
    const result = await subscribeToPush();
    setPermission(Notification.permission);
    if (explain && !result.success && Notification.permission === "granted") alert(result.error ?? "Couldn't turn on alerts in this browser.");
  };

  return (
    <form
      action={() =>
        onSave({
          txReminder: reminder,
          txReminderMode: reminderMode,
          txReminderHour: reminderHour,
          notifyIdExpiry: idExpiry,
          notifyTaskReminders: taskReminders,
          // Only Bills' switch is read (by the daily bill alerts); the old timing and quiet hours did nothing.
          notifications: [{ module: "BILLS", enabled: upcoming, timingHours: bills?.timingHours ?? 24, quietHoursStart: null, quietHoursEnd: null }],
        })
      }
      className="space-y-6"
    >
      {permission !== null && permission !== "granted" && (
        <button
          type="button"
          onClick={() => void registerForAlerts(true)}
          className="mx-5 mt-4 flex w-[calc(100%-2.5rem)] items-center gap-3.5 rounded-card bg-expense/10 px-4 py-4 text-left transition-colors hover:bg-expense/15 sm:mx-10 sm:w-[calc(100%-5rem)]"
        >
          <BellOff size={24} className="shrink-0 text-expense" aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-expense">Notifications Disabled</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-fg">
              {permission === "denied"
                ? "Blocked by this browser. Allow notifications for this site in your browser's site settings."
                : "Tap here to enable notifications in your device's settings page"}
            </span>
          </span>
        </button>
      )}

      <MacCard
        title="This device"
        description="Alerts and reminders as notifications on this phone or computer."
      >
        <MacRow
          label="Alerts on this device"
          sub={
            desktopAlerts && permission === "granted"
              ? "Browser permission active. Alerts fire when notifications trigger."
              : permission === "denied"
              ? "Blocked by browser. Allow notifications in site settings to enable."
              : "Click to request native desktop notification permissions."
          }
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleDesktopAlerts}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                desktopAlerts && permission === "granted"
                  ? "border border-line bg-surface-muted text-muted hover:text-fg"
                  : "bg-container text-on-container hover:opacity-90"
              }`}
            >
              {desktopAlerts && permission === "granted" ? "Turn off" : "Turn on"}
            </button>
          </div>
        </MacRow>
      </MacCard>

      <MacCard
        title="Cashflow"
        description="A daily nudge to add your transactions, and alerts for bills coming up."
      >
        <MacRow
          label="Transaction reminder"
          sub={
            reminder && permission !== null && permission !== "granted"
              ? "This browser hasn't allowed notifications yet, so the reminder can't reach it: tap the banner above."
              : "A push alert reminding you to add the day's transactions."
          }
        >
          <MacToggle
            checked={reminder}
            aria-label="Add Transaction Reminder"
            onChange={(on) => {
              setReminder(on);
              if (on) void registerForAlerts(false);
            }}
          />
        </MacRow>
        {reminder && (
          <>
            <MacRow label="Reminder Type" sub="When the reminder is sent." className="flex-wrap pl-8 [&>div:first-child]:min-w-[12rem]">
              <select
                value={reminderMode}
                onChange={(e) => setReminderMode(e.target.value)}
                aria-label="Reminder Type"
                className="max-w-full rounded-xl border border-line bg-surface-muted/60 px-2.5 py-1.5 text-xs text-fg"
              >
                <option value="unopened">If the app was not already opened today</option>
                <option value="daily">Every day</option>
              </select>
            </MacRow>
            <MacRow label="Alert Time" sub="India time: reminders go out within that hour." className="pl-8">
              <select
                value={reminderHour}
                onChange={(e) => setReminderHour(Number(e.target.value))}
                aria-label="Alert Time"
                className="rounded-xl border border-line bg-surface-muted/60 px-2.5 py-1.5 text-xs text-fg"
              >
                {REMINDER_HOURS.map((hour) => (
                  <option key={hour} value={hour}>
                    {new Date(2000, 0, 1, hour).toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit", hour12: hour12() })}
                  </option>
                ))}
              </select>
            </MacRow>
          </>
        )}
        <MacRow label="Upcoming bills" sub="Bills and subscriptions due in the next 3 days.">
          <MacToggle checked={upcoming} onChange={setUpcoming} aria-label="Upcoming Transactions" />
        </MacRow>
      </MacCard>

      <MacCard title="Other modules">
        <MacRow label="My IDs expiring" sub="A week before a document expires (sent with the daily alerts).">
          <MacToggle checked={idExpiry} aria-label="My IDs expiring" onChange={(on) => { setIdExpiry(on); if (on) void registerForAlerts(false); }} />
        </MacRow>
        <MacRow label="To-Do reminders" sub="For reminder times from about 15:00 to 23:00 India time, when the evening alerts run. Earlier ones aren't sent.">
          <MacToggle checked={taskReminders} aria-label="To-Do reminders" onChange={(on) => { setTaskReminders(on); if (on) void registerForAlerts(false); }} />
        </MacRow>
      </MacCard>

      <div className="flex justify-end px-5 sm:px-10">
        <MacSaveButton saving={saving} label="Save" />
      </div>
    </form>
  );
}

// Appearance › Theme: accent colour and light or dark.
function AppearancePanel({ profile }: { profile: Profile }) {
  return (
    <MacCard title="Theme" description="Accent colour and light or dark.">
      <div className="px-5 py-2 sm:px-10">
        <AppearanceControls initialTheme={profile.theme} initialAccent={profile.accentColor} />
      </div>
    </MacCard>
  );
}

// Security: password, sign out everywhere, and the Vault's own keys. The PIN and two-factor rows are gone (2026-11-20):
// nothing asked for the PIN and sign-in never used the 2FA flag.
function SecurityPanel({ profile }: { profile: Profile }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function signOutEverywhere() {
    if (!confirm("Sign out on every device, this one too? You'll sign in again.")) return;
    setBusy(true);
    const res = await fetch("/api/user/sign-out-everywhere", { method: "POST" }).catch(() => null);
    if (res?.ok) return void signOutAndClear();
    setBusy(false);
    setError("Couldn't sign out everywhere. Try again.");
  }
  return (
    <>
      <MacCard title="Password">
        <ChangePasswordCard role={profile.role} />
      </MacCard>
      <MacCard title="Sessions">
        <ActionRow icon={LogOut} title="Sign out everywhere" sub="Ends every session on every device, this one too"
          right={<button type="button" disabled={busy} onClick={() => void signOutEverywhere()} className="shrink-0 rounded-full bg-container/60 px-4 py-2 text-sm font-semibold text-expense disabled:opacity-50">{busy ? "…" : "Sign out"}</button>} />
        {error && <p role="alert" className="px-5 text-sm text-danger sm:px-10">{error}</p>}
      </MacCard>
      {profile.role === "ADMIN" && <ViewPasswordCard />}
      <MacCard title="Vault">
        <ActionRow icon={Lock} title="Vault security" sub="Master password, passkeys and recovery kit, in Vault" href="/vault" right={<ChevronRight size={22} className="shrink-0 text-fg/60" />} />
      </MacCard>
    </>
  );
}

// Admin Panel
function AdminPanel({ data }: { data: SettingsData }) {
  return (
    <>
      <MacCard title="People">
        <ActionRow icon={UsersRound} title="Accounts & invites" sub="Invite someone (up to 15 accounts), members, sign-outs and quotas" href="/settings/users" right={<ChevronRight size={22} className="shrink-0 text-fg/60" />} />
      </MacCard>

      {/* Administrator Accounts */}
      <MacCard
        title="Administrator accounts"
        description="Accounts with access to system operations and shared database tables."
      >
        {data.users.map((user) => (
          <MacRow
            key={user.id}
            label={
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">
                  {(user.name || "A").charAt(0).toUpperCase()}
                </div>
                <span>{user.name}</span>
              </div>
            }
            sub={user.email}
          >
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-[10px] font-semibold text-accent">
                {user.role}
              </span>
            </div>
          </MacRow>
        ))}
      </MacCard>

      {/* Activity Timeline */}
      <MacCard
        title="Activity & audit history"
        description="Recent configuration changes and administrative operations."
      >
        {data.activity.length === 0 ? (
          <div className="p-4 text-xs text-muted">No recent activity recorded.</div>
        ) : (
          data.activity.map((item) => (
            <MacRow
              key={item.id}
              label={item.summary}
              sub={`${item.action} · ${formatDate(item.createdAt)}`}
            >
              <span className="h-2 w-2 rounded-full bg-accent inline-block" />
            </MacRow>
          ))
        )}
      </MacCard>
    </>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(dateLocale(), { hour12: hour12(), 
    dateStyle: "medium",
    timeStyle: "short",
  });
}
