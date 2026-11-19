"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Bell,
  BellOff,
  Info,
  MoreHorizontal,
  RotateCcw,
  Settings,
  Upload,
  ChevronRight,
  CircleUserRound,
  GitFork,
  HardDrive,
  LockKeyhole,
  LogOut,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
  UsersRound,
  Sliders,
  CheckCircle2,
} from "@/components/icons/lucide";
import { signOutAndClear } from "@/lib/signOutClean";
import { AppIcon } from "@/components/icons/AppIcon";
import { PageHeader } from "@/components/ui/PageHeader";
import { useIconTheme } from "@/components/icons/IconProvider";
import { ICON_THEME_IDS, ICON_THEMES, toIconTheme } from "@/components/icons/iconThemes";
import type { IconName } from "@/components/icons/iconRegistry";
import { DASHBOARD_DEFAULTS, videoTitle, type DashboardPrefs, type HomeVideo } from "@/components/mood/prefs";
import { AppearanceControls } from "@/theme/AppearanceControls";
import { NUMBER_FORMATS, formatAmount, formatPercent, type DisplayPrefs } from "@/lib/display";
import { Segmented } from "@/components/ui/Segmented";
import { PhotoPicker } from "@/components/settings/PhotoPicker";
import { BuddyPicker } from "@/components/settings/BuddyPicker";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { DataStorage } from "@/components/storage/DataStorage";
import { SystemTelemetry } from "@/components/settings/SystemTelemetry";
import { UsedReposView } from "@/components/UsedReposView";
import {
  MacCard,
  MacRow,
  MacToggle,
  MacField,
  MacSelect,
  MacSaveButton,
} from "@/components/settings/MacControls";
import { QuickControlCenter } from "@/components/settings/QuickControlCenter";
import { SidebarEditor } from "@/components/settings/SidebarEditor";
import { CashewScreens } from "@/components/settings/CashewScreens";
import { AboutPanel } from "@/components/settings/AboutPanel";
import { isCashewSection, sectionForOldBudgetTools } from "@/lib/cashewSections";
import { showLocalNotification, subscribeToPush } from "@/lib/pushClient";
import { REMINDER_HOURS } from "@/lib/txReminder";
import { dateLocale, hour12 } from "@/lib/displayState";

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
  iconTheme: string;
  twoFactorOn: boolean;
  createdAt: string;
  updatedAt: string;
  hasPin: boolean;
  txReminder: boolean;
  txReminderMode: string;
  txReminderHour: number;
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
  | "preferences"
  | "notifications"
  | "appearance"
  | "security"
  | "data"
  | "admin"
  | "telemetry"
  | "credits"
  | "about"
  | "more"
  | "cashew-settings"
  | "activity"
  | "backup";

// `find`: the settings inside each section, so "Search settings" can point at the section that holds one.
const sections: {
  id: Section;
  label: string;
  icon: typeof CircleUserRound;
  find: string;
}[] = [
  { id: "account", label: "Profile", icon: CircleUserRound, find: "name nickname email phone photo avatar account role" },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal, find: "country region timezone currency date time format number short numbers percentage week sidebar home video mascot info bar" },
  { id: "notifications", label: "Notifications", icon: Bell, find: "push alerts reminders module quiet hours do not disturb cashflow transaction reminder upcoming transactions bills" },
  { id: "appearance", label: "Appearance", icon: Palette, find: "theme dark light accent colour color palette language contrast animations motion compact headers icons" },
  { id: "security", label: "Privacy & Security", icon: ShieldCheck, find: "password view password pin biometric two-factor 2fa sign in" },
  { id: "data", label: "Data & Storage", icon: HardDrive, find: "google drive files storage backup export import archive trash" },
  { id: "admin", label: "Users & Access", icon: UsersRound, find: "users members invites accounts administrator activity audit service status" },
  { id: "telemetry", label: "System Telemetry", icon: HardDrive, find: "errors logs database neon tables" },
  { id: "credits", label: "Credits", icon: GitFork, find: "open source libraries repos licences licenses" },
  // Below Credits: Cashew's own screens (back at the owner's request on 2026-11-17), one section each since 2026-11-18.
  { id: "about", label: "About", icon: Info, find: "sarvix core app details development team graphics major tools release" },
  { id: "more", label: "More", icon: MoreHorizontal, find: "cashew budget all spending subscriptions scheduled goals loans accounts categories titles bill splitter" },
  { id: "cashew-settings", label: "Settings", icon: Settings, find: "cashew budget home page more options transactions accounts budgets goals titles formatting import export csv" },
  { id: "activity", label: "Activity Log", icon: RotateCcw, find: "cashew budget transaction activity log history restore deleted" },
  { id: "backup", label: "Backup", icon: Upload, find: "cashew budget backup export import data file" },
];

export default function SettingsPage() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [section, setSection] = useState<Section>("account");
  const [showControlCenter, setShowControlCenter] = useState(false);
  const [find, setFind] = useState("");
  const [cashewVisit, setCashewVisit] = useState(0); // clicking a Cashew section, even the open one, shows its screen
  const router = useRouter();
  const searchParams = useSearchParams();

  // The sidebar deep-links to /settings?section=...; keep the visible section in sync with the URL.
  useEffect(() => {
    const requested = searchParams.get("section");
    if (requested && sections.some((item) => item.id === requested)) {
      setSection(requested as Section);
    } else if (requested === "budget-tools") {
      // The old Budget tools links (?page=<screen>) open the section that screen became (lib/cashewSections.ts).
      const moved = sectionForOldBudgetTools(searchParams.get("page"));
      if (sections.some((item) => item.id === moved)) setSection(moved as Section);
      router.replace(`/settings?section=${moved}`, { scroll: false });
    }
  }, [searchParams, router]);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  async function load() {
    const response = await fetch("/api/settings");
    if (response.ok) {
      const next = await response.json();
      setData(next);
    }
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
    });
    const result = await response.json();
    setSaving(false);
    if (!response.ok) {
      setMessage({ text: result.error || "Could not save settings", ok: false });
      return;
    }
    setMessage({ text: "Settings saved", ok: true });
    await load();
    router.refresh();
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

  const visibleSections =
    data.profile.role === "ADMIN"
      ? sections
      : sections.filter((item) => item.id !== "admin" && item.id !== "telemetry");
  const matching = (text: string) => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return visibleSections.filter((item) => words.every((w) => `${item.label} ${item.find}`.toLowerCase().includes(w)));
  };
  const listed = matching(find);
  // A member's link to an admin section (?section=admin) opens Profile: admin-only parts stay out of their HTML.
  const current = visibleSections.find((item) => item.id === section) ?? visibleSections[0];
  const CurrentIcon = current.icon;
  const open = (id: Section) => {
    setSection(id);
    if (isCashewSection(id)) setCashewVisit((n) => n + 1);
    router.replace(`/settings?section=${id}`, { scroll: false });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="relative min-h-screen"
    >
      {/* Cashew's settings page: the page header, then the sections as rounded rows */}
      <PageHeader
        title="Settings"
        actions={
          <button
            type="button"
            id="control-center-toggle"
            aria-label="Control Center"
            aria-expanded={showControlCenter}
            onClick={() => setShowControlCenter(!showControlCenter)}
            className="flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold"
          >
            <Sliders size={18} />
            <span className="hidden sm:inline">Control Center</span>
          </button>
        }
      />
      <div className="relative mx-auto max-w-6xl p-5 sm:p-8">

        <QuickControlCenter
          isOpen={showControlCenter}
          onClose={() => setShowControlCenter(false)}
          paletteId={data.profile.palette}
          onSelectSection={(sec) => {
            if (sections.some((s) => s.id === sec)) open(sec as Section);
          }}
        />

        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside>
            <button
              type="button"
              onClick={() => {
                setSection("account");
                router.replace(`/settings?section=account`, { scroll: false });
              }}
              className={`mb-3 flex w-full items-center gap-3 rounded-card p-3 text-left ${current.id === "account" ? "bg-container text-on-container" : "bg-surface-muted hover:bg-surface-strong"}`}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-base font-bold text-on-accent">
                {data.profile.name ? data.profile.name.charAt(0).toUpperCase() : "U"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-semibold">{data.profile.name || "Administrator"}</span>
                <span className="block truncate text-sm opacity-75">{data.profile.role === "ADMIN" ? "Administrator" : "User"}</span>
              </span>
              <ChevronRight size={20} className="shrink-0 opacity-70" />
            </button>

            <label className="relative mb-3 flex items-center">
              <span className="pointer-events-none absolute left-4 text-muted">
                <AppIcon name="search" size={16} />
              </span>
              <input
                type="search"
                value={find}
                onChange={(e) => {
                  setFind(e.target.value);
                  // Typing jumps to the first section that holds the setting, so the right pane matches the list.
                  const hits = matching(e.target.value);
                  if (hits.length && !hits.some((item) => item.id === current.id)) open(hits[0].id);
                }}
                placeholder="Search settings"
                aria-label="Search settings"
                className="h-11 w-full rounded-full bg-surface-muted pl-11 pr-4 text-sm text-fg outline-none focus:ring-2 focus:ring-accent"
              />
            </label>

            {/* Laptops: Cashew's pill list. Phones: one grouped card of rows, each with a chevron, sign out last in red. */}
            <nav className="flex flex-col gap-0.5 max-lg:gap-0 max-lg:overflow-hidden max-lg:rounded-card max-lg:bg-surface max-lg:shadow-card" aria-label="Settings sections">
              {!listed.length && <p className="px-4 py-3 text-sm text-muted">No setting matches &ldquo;{find.trim()}&rdquo;.</p>}
              {listed.map((item) => {
                const Icon = item.icon;
                const isActive = current.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => open(item.id)}
                    className={`flex w-full items-center gap-4 rounded-full px-4 py-3 text-left text-[15px] max-lg:min-h-[52px] max-lg:rounded-none max-lg:border-line max-lg:[&:not(:first-child)]:border-t ${
                      isActive ? "bg-container font-semibold text-on-container" : "text-fg hover:bg-sb-hover"
                    }`}
                  >
                    <Icon size={22} className={isActive ? "" : "text-secondary"} />
                    <span className="flex-1 truncate">{item.label}</span>
                    <ChevronRight size={18} aria-hidden="true" className="shrink-0 opacity-60 lg:hidden" />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => signOutAndClear()}
                className="mt-3 flex w-full items-center gap-4 rounded-full px-4 py-3 text-left text-[15px] text-danger hover:bg-danger/10 max-lg:mt-0 max-lg:min-h-[52px] max-lg:rounded-none max-lg:border-t max-lg:border-line"
              >
                <LogOut size={22} />
                <span>Sign out</span>
              </button>
            </nav>
          </aside>

            {/* Content Pane */}
            <main className="min-w-0">
              <h2 className="mb-5 flex items-center gap-3 text-xl font-bold text-fg">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-container text-on-container">
                  <CurrentIcon size={20} />
                </span>
                {current.label}
              </h2>

              {/* Alert / Save Message */}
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

              {/* Tab: Profile (Account) */}
              {current.id === "account" && (
                <AccountPanel profile={data.profile} onSave={save} saving={saving} />
              )}

              {/* Tab: Preferences */}
              {current.id === "preferences" && (
                <div className="space-y-6">
                  <PreferencesPanel profile={data.profile} onSave={save} saving={saving} />
                  <FormattingPanel />
                  <SidebarEditor />
                  <DashboardPrefsPanel />
                </div>
              )}

              {/* Tab: Notifications */}
              {current.id === "notifications" && (
                <NotificationsPanel data={data} onSave={save} saving={saving} />
              )}

              {/* Tab: Appearance */}
              {current.id === "appearance" && (
                <div className="space-y-6">
                  <AppearancePanel profile={data.profile} onSave={save} saving={saving} />
                  <AccessibilityPanel />
                  <IconsPanel />
                </div>
              )}

              {/* Tab: Security */}
              {current.id === "security" && (
                <SecurityPanel profile={data.profile} />
              )}

              {/* Tab: Data & Storage */}
              {current.id === "data" && <DataStorage />}

              {/* Tab: Admin */}
              {current.id === "admin" && <AdminPanel data={data} />}

              {/* Tab: System Telemetry */}
              {current.id === "telemetry" && <SystemTelemetry />}

              {/* Tab: Credits */}
              {current.id === "credits" && <UsedReposView />}

              {/* The app's About screen is intentionally independent of Cashew. */}
              {current.id === "about" && <AboutPanel />}

              {/* Below Credits: Cashew's own screens (ADR 0007). One frame for all four, kept mounted while you move between
                  them, so Cashew loads once. */}
              {isCashewSection(current.id) && (
                <CashewScreens
                  look={{ palette: data.profile.palette, theme: data.profile.theme, accent: data.profile.accentColor, language: data.profile.language, timeFormat: data.profile.timeFormat }}
                  section={current.id}
                  visit={cashewVisit}
                />
              )}
            </main>
        </div>
      </div>
    </motion.div>
  );
}

const SELECT =
  "rounded-[15px] bg-surface-muted px-4 py-3 text-sm text-fg outline-none transition focus:ring-2 focus:ring-accent";

// How every page shows numbers and motion (lib/display.ts, Cashew's settings): each change saves at once, then the page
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

// Cashew's Formatting settings, for the whole app: amounts, short totals, percentages and weeks.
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

// Cashew's style settings that change how the whole app looks and moves.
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

const PREVIEW_ICONS: IconName[] = [
  "home",
  "credit-card",
  "money",
  "bank",
  "security",
  "settings",
  "wallet",
  "notification",
];

// Icon System Customizer
function IconsPanel() {
  const { theme, setTheme } = useIconTheme();
  const [status, setStatus] = useState("");

  async function choose(value: string) {
    const next = toIconTheme(value);
    const previous = theme;
    setTheme(next);
    setStatus("Saving...");
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ iconTheme: next }),
    });
    if (response.ok) {
      setStatus("Saved");
    } else {
      setTheme(previous);
      setStatus("Could not save. Kept your previous icons.");
    }
  }

  return (
    <MacCard
      title="System icons"
      description="Choose how small icons (buttons, lists, chips) appear throughout the dashboard."
    >
      <MacRow
        label="Icon pack"
        sub={ICON_THEMES[theme].description}
      >
        <div className="flex items-center gap-2">
          <select
            value={theme}
            onChange={(event) => choose(event.target.value)}
            aria-label="Icon pack"
            className={SELECT}
          >
            {ICON_THEME_IDS.map((id) => (
              <option key={id} value={id}>
                {ICON_THEMES[id].label}
              </option>
            ))}
          </select>
          {status && <span className="text-xs text-accent">{status}</span>}
        </div>
      </MacRow>

      <div className="p-4 bg-surface-muted/20">
        <div className="text-xs font-medium text-muted mb-2">
          Live Icon Preview {theme === "rive" ? "(interactive)" : ""}
        </div>
        <div className={`flex flex-wrap items-center gap-2.5 rounded-xl border border-line/60 bg-surface/50 p-3 ${theme === "default" ? "text-fg" : "text-accent"}`}>
          {PREVIEW_ICONS.map((name) => (
            <span
              key={name}
              title={name}
              className={`flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft transition hover:scale-105 ${theme === "default" ? "text-fg" : "text-accent"}`}
            >
              <AppIcon name={name} size={22} aria-label={name} />
            </span>
          ))}
        </div>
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
        title="Apple ID & account basics"
        description="The identity and contact details connected to this dashboard."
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
        title="Avatars & iconography"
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

      <MacCard
        title="System account metadata"
        description="Created date and authorization privileges for this account."
      >
        <MacRow label="Account created" sub="Registration timestamp">
          <span className="font-mono text-xs text-muted">{formatDate(profile.createdAt)}</span>
        </MacRow>
        <MacRow label="Security role" sub="Administrative access grant">
          <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
            {profile.role}
          </span>
        </MacRow>
      </MacCard>

      <div className="flex justify-end">
        <MacSaveButton saving={saving} label="Save Account Details" />
      </div>

      <div className="border-t border-line/60 pt-6">
        <BuddyPicker initial={profile.buddyOutfit ?? null} />
      </div>
    </form>
  );
}

// Preferences Panel
function PreferencesPanel({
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
        title="Language & region"
        description="Your primary currency opens Cashflow and Wealth; the date and time formats apply on every page and in Cashflow."
      >
        <div className="grid gap-3.5 p-4 sm:grid-cols-2">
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

      <div className="flex justify-end">
        <MacSaveButton saving={saving} label="Save Regional Preferences" />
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

  // Cashflow reminders (from Cashew's notification settings; lib/txReminder.ts). Upcoming Transactions is the Bills
  // module's switch, so the two stay in step.
  const [reminder, setReminder] = useState(data.profile.txReminder);
  const [reminderMode, setReminderMode] = useState(data.profile.txReminderMode);
  const [reminderHour, setReminderHour] = useState(data.profile.txReminderHour);
  const [upcoming, setUpcoming] = useState(values.find((item) => item.module === "BILLS")?.enabled ?? true);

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
      action={(form) =>
        onSave({
          txReminder: reminder,
          txReminderMode: reminderMode,
          txReminderHour: reminderHour,
          notifications: values.map((item) => ({
            module: item.module,
            enabled: form.get(`enabled-${item.module}`) === "on",
            timingHours: Number(form.get(`timing-${item.module}`)),
            quietHoursStart: form.get("quietStart"),
            quietHoursEnd: form.get("quietEnd"),
          })),
        })
      }
      className="space-y-6"
    >
      {permission !== null && permission !== "granted" && (
        <button
          type="button"
          onClick={() => void registerForAlerts(true)}
          className="flex w-full items-center gap-3.5 rounded-card bg-expense/10 px-4 py-4 text-left transition-colors hover:bg-expense/15"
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
        title="Desktop push alerts"
        description="Receive instant native browser notifications for upcoming bills, budget threshold alerts, and morning weigh-ins."
      >
        <MacRow
          label="Enable Desktop Push Alerts"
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
              {desktopAlerts && permission === "granted" ? "Disable" : "Enable Push Alerts"}
            </button>
          </div>
        </MacRow>
      </MacCard>

      <MacCard
        title="Cashflow reminders"
        description="A daily nudge to add your transactions, and alerts for bills coming up."
      >
        <MacRow
          label="Add Transaction Reminder"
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
        <MacRow label="Upcoming Transactions" sub="Bills and subscriptions due in the next 3 days. Same switch as Bills below.">
          <MacToggle checked={upcoming} onChange={setUpcoming} aria-label="Upcoming Transactions" />
        </MacRow>
      </MacCard>

      <MacCard
        title="Module notifications"
        description="Choose which shared modules generate banner badges and chime reminders."
      >
        {values.map((item) => (
          <MacRow
            key={item.module}
            label={labelize(item.module)}
            sub={`Alert triggers for upcoming ${labelize(item.module).toLowerCase()}`}
          >
            <div className="flex items-center gap-3">
              <select
                name={`timing-${item.module}`}
                defaultValue={item.timingHours}
                className="rounded-xl border border-line bg-surface-muted/60 px-2.5 py-1.5 text-xs text-fg"
              >
                <option value="0">Same day</option>
                <option value="24">1 day before</option>
                <option value="48">2 days before</option>
                <option value="168">1 week before</option>
              </select>
              <input
                type="checkbox"
                name={`enabled-${item.module}`}
                {...(item.module === "BILLS"
                  ? { checked: upcoming, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setUpcoming(e.target.checked) }
                  : { defaultChecked: item.enabled })}
                className="h-5 w-5 accent-[var(--accent)] cursor-pointer rounded"
              />
            </div>
          </MacRow>
        ))}
      </MacCard>

      <MacCard
        title="Quiet hours & Do Not Disturb"
        description="Mute dashboard audio chimes during scheduled night hours."
      >
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <MacField
            label="Quiet hours start"
            name="quietStart"
            type="time"
            defaultValue="22:00"
          />
          <MacField
            label="Quiet hours end"
            name="quietEnd"
            type="time"
            defaultValue="07:00"
          />
        </div>
      </MacCard>

      <div className="flex justify-end">
        <MacSaveButton saving={saving} label="Save Notification Rules" />
      </div>
    </form>
  );
}

// Appearance Panel
function AppearancePanel({
  profile,
  onSave,
  saving,
}: {
  profile: Profile;
  onSave: (payload: Record<string, unknown>) => void;
  saving: boolean;
}) {
  return (
    <div className="space-y-6">
      <MacCard
        title="Appearance & theme"
        description="Accent colour, Material You and theme."
      >
        <div className="p-4 sm:p-5">
          <AppearanceControls
            initialPalette={profile.palette}
            initialTheme={profile.theme}
            initialAccent={profile.accentColor}
          />
        </div>
      </MacCard>

      <form
        action={(form) => onSave({ language: form.get("language") })}
        className="space-y-4"
      >
        <MacCard
          title="Display language"
          description="Default interface language across menus and cards."
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
            <div className="flex-1">
              <MacSelect
                label="Language"
                name="language"
                value={profile.language}
                options={["en", "te", "ta", "kn", "ml"]}
              />
            </div>
            <div className="sm:self-end">
              <MacSaveButton saving={saving} label="Save Language" />
            </div>
          </div>
        </MacCard>
      </form>
    </div>
  );
}

// Privacy & Security Panel
function SecurityPanel({ profile }: { profile: Profile }) {
  return (
    <div className="space-y-6">
      <ChangePasswordCard role={profile.role} />

      {/* Step-up Security */}
      <MacCard
        title="Step-up biometric & PIN verification"
        description="Controls prepared for Vault, Banking, Finance, and Visa re-authentication."
      >
        <MacRow
          label="PIN protection"
          sub={
            profile.hasPin
              ? "A step-up PIN is configured and active."
              : "No step-up PIN configured yet."
          }
        >
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                profile.hasPin
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-surface-muted text-muted"
              }`}
            >
              {profile.hasPin ? "Configured" : "None"}
            </span>
            <LockKeyhole size={16} className="text-muted" />
          </div>
        </MacRow>

        <MacRow
          label="Two-factor authentication (2FA)"
          sub="Authenticator app enrollment (TOTP) for step-up verification."
        >
          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            Planned
          </span>
        </MacRow>
      </MacCard>
    </div>
  );
}

// Admin Panel
function AdminPanel({ data }: { data: SettingsData }) {
  return (
    <div className="space-y-6">
      {/* Multi-Tenant Control Hub Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
        <div>
          <h3 className="text-sm font-bold text-fg">Multi-Tenant User Management</h3>
          <p className="text-xs text-muted">Generate 1-time invite links, manage tenant accounts, and monitor soft quotas.</p>
        </div>
        <a
          href="/settings/users"
          className="hit inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-bold text-on-accent hover:opacity-90 transition-all shadow-sm"
        >
          <span>Manage Tenants & Invites</span>
          <ChevronRight size={14} />
        </a>
      </div>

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

      {/* System Status Indicators */}
      <MacCard
        title="Service status"
        description="Database and authentication status."
      >
        <div className="grid gap-3.5 p-4 sm:grid-cols-2">
          <StatusCard label="PostgreSQL Database" value="Connected" state="good" />
          <StatusCard label="NextAuth Session" value="Active" state="good" />
        </div>
      </MacCard>
    </div>
  );
}

function StatusCard({
  label,
  value,
  state = "good",
}: {
  label: string;
  value: string;
  state?: "good" | "warn";
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface-muted/30 p-3.5">
      <div className="text-[11px] font-medium text-muted">{label}</div>
      <div className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-fg">
        <span
          className={`h-2 w-2 rounded-full ${
            state === "good" ? "bg-emerald-500" : "bg-amber-500"
          }`}
        />
        <span>{value}</span>
      </div>
    </div>
  );
}

function labelize(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(dateLocale(), { hour12: hour12(), 
    dateStyle: "medium",
    timeStyle: "short",
  });
}
