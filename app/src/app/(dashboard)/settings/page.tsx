"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Bell,
  ChevronRight,
  CircleUserRound,
  GitFork,
  HardDrive,
  KeyRound,
  Laptop,
  LockKeyhole,
  LogOut,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
  UsersRound,
  Sliders,
  CheckCircle2,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { AppIcon } from "@/components/icons/AppIcon";
import { useIconTheme } from "@/components/icons/IconProvider";
import { ICON_THEME_IDS, ICON_THEMES, toIconTheme } from "@/components/icons/iconThemes";
import type { IconName } from "@/components/icons/iconRegistry";
import { AUTO, GROUPS, SURPRISE, WORLDS } from "@/components/mood/registry";
import { DASHBOARD_DEFAULTS, type DashboardPrefs } from "@/components/mood/prefs";
import { AppearanceControls } from "@/theme/AppearanceControls";
import { PhotoPicker } from "@/components/settings/PhotoPicker";
import { BuddyPicker } from "@/components/settings/BuddyPicker";
import { DataStorage } from "@/components/storage/DataStorage";
import { ResetAdmin } from "@/components/settings/ResetAdmin";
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

type SettingsData = {
  profile: Profile;
  notifications: NotificationPreference[];
  activity: Activity[];
  sessions: Session[];
  users: Account[];
  notificationModules: string[];
};

type Profile = {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  profilePhotoUrl: string | null;
  brandPhotoUrl: string | null;
  buddyOutfit: string | null;
  nickname: string | null;
  role: "ADMIN" | "USER";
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
};

type NotificationPreference = {
  module: string;
  enabled: boolean;
  timingHours: number;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
};

type Activity = { id: string; action: string; summary: string; createdAt: string };
type Session = { id: string; device: string | null; lastActiveAt: string; createdAt: string; expiresAt: string };
type Account = { id: string; name: string; email: string; role: string; createdAt: string };
type Section =
  | "account"
  | "preferences"
  | "notifications"
  | "appearance"
  | "security"
  | "data"
  | "admin"
  | "credits";

const sections: {
  id: Section;
  label: string;
  icon: typeof CircleUserRound;
  iconBg: string;
}[] = [
  { id: "account", label: "Profile", icon: CircleUserRound, iconBg: "bg-[#007aff]" },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal, iconBg: "bg-[#af52de]" },
  { id: "notifications", label: "Notifications", icon: Bell, iconBg: "bg-[#ff3b30]" },
  { id: "appearance", label: "Appearance", icon: Palette, iconBg: "bg-[#ff9500]" },
  { id: "security", label: "Privacy & Security", icon: ShieldCheck, iconBg: "bg-[#34c759]" },
  { id: "data", label: "Data & Storage", icon: HardDrive, iconBg: "bg-[#5ac8fa]" },
  { id: "admin", label: "Users & Access", icon: UsersRound, iconBg: "bg-[#5856d6]" },
  { id: "credits", label: "Credits", icon: GitFork, iconBg: "bg-[#8e8e93]" },
];

export default function SettingsPage() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [section, setSection] = useState<Section>("account");
  const [showControlCenter, setShowControlCenter] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  // The sidebar deep-links to /settings?section=...; keep the visible section in sync with the URL.
  useEffect(() => {
    const requested = searchParams.get("section");
    if (requested && sections.some((item) => item.id === requested)) {
      setSection(requested as Section);
    }
  }, [searchParams]);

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
          <span>Loading System Settings...</span>
        </div>
      </div>
    );
  }

  const visibleSections =
    data.profile.role === "ADMIN"
      ? sections
      : sections.filter((item) => item.id !== "admin");

  const currentSectionMeta = sections.find((s) => s.id === section);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="relative min-h-screen p-4 sm:p-6 lg:p-8"
    >
      <div className="mx-auto max-w-6xl">
        {/* macOS Sequoia Window Shell */}
        <div className="overflow-hidden rounded-3xl border border-line bg-surface/80 shadow-2xl backdrop-blur-xl transition-all">
          {/* macOS Titlebar */}
          <div className="relative flex items-center justify-between border-b border-line/60 bg-surface-muted/40 px-4 py-3 sm:px-6">
            {/* Traffic Lights */}
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#ff5f56] border border-[#e0443e] shadow-sm inline-block" />
              <span className="h-3 w-3 rounded-full bg-[#ffbd2e] border border-[#dea123] shadow-sm inline-block" />
              <span className="h-3 w-3 rounded-full bg-[#27c93f] border border-[#1aab29] shadow-sm inline-block" />
              <span className="ml-3 hidden text-xs font-semibold text-muted sm:inline-block">
                System Settings
              </span>
            </div>

            {/* Window Center Title */}
            <div className="text-center font-semibold text-sm text-fg tracking-tight flex items-center gap-2">
              <span>{currentSectionMeta?.label || "Settings"}</span>
              <span className="hidden sm:inline-block rounded-full bg-accent/10 px-2.5 py-0.5 text-[10px] font-mono text-accent">
                Pi 5 Hub
              </span>
            </div>

            {/* Quick Control Center Trigger */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="control-center-toggle"
                aria-label="Control Center"
                onClick={() => setShowControlCenter(!showControlCenter)}
                className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition duration-150 ${
                  showControlCenter
                    ? "bg-[#007aff] text-white shadow-sm"
                    : "border border-line bg-surface-muted/70 text-fg hover:bg-surface-muted"
                }`}
              >
                <Sliders size={13} className={showControlCenter ? "text-white" : "text-[#007aff]"} />
                <span className="hidden sm:inline">Control Center</span>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              </button>
            </div>
          </div>

          {/* Floating Quick Control Center Popover */}
          <QuickControlCenter
            isOpen={showControlCenter}
            onClose={() => setShowControlCenter(false)}
            currentTheme={data.profile.theme}
            paletteId={data.profile.palette}
            onSelectSection={(sec) => {
              if (sections.some((s) => s.id === sec)) {
                setSection(sec as Section);
                router.replace(`/settings?section=${sec}`, { scroll: false });
              }
            }}
          />

          {/* Main Body: Sidebar + Detail Pane */}
          <div className="grid lg:grid-cols-[250px_minmax(0,1fr)] min-h-[640px]">
            {/* macOS Sidebar */}
            <aside className="border-b lg:border-b-0 lg:border-r border-line/60 bg-surface-muted/20 p-3 sm:p-4">
              {/* Apple ID Style User Card */}
              <div
                onClick={() => {
                  setSection("account");
                  router.replace(`/settings?section=account`, { scroll: false });
                }}
                className={`group mb-4 flex cursor-pointer items-center gap-3 rounded-2xl border p-2.5 transition duration-150 ${
                  section === "account"
                    ? "border-accent/40 bg-accent/10 shadow-sm"
                    : "border-transparent bg-surface/50 hover:bg-surface hover:border-line/60"
                }`}
              >
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#007aff] to-[#5856d6] text-white font-bold text-sm shadow-md">
                  {data.profile.name ? data.profile.name.charAt(0).toUpperCase() : "U"}
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-surface" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-fg">
                    {data.profile.name || "Administrator"}
                  </div>
                  <div className="truncate text-[11px] text-muted">
                    Apple Account · {data.profile.role}
                  </div>
                </div>
                <ChevronRight size={14} className="text-muted group-hover:text-fg transition" />
              </div>

              {/* Navigation List */}
              <nav className="space-y-1">
                {visibleSections.map((item) => {
                  const Icon = item.icon;
                  const isActive = section === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setSection(item.id);
                        router.replace(`/settings?section=${item.id}`, { scroll: false });
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition duration-150 ${
                        isActive
                          ? "bg-[#007aff] text-white shadow-sm font-semibold"
                          : "text-fg/80 hover:bg-surface-muted/60"
                      }`}
                    >
                      {/* macOS Colored Icon Box */}
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white shadow-sm ${item.iconBg}`}
                      >
                        <Icon size={14} />
                      </span>
                      <span className="flex-1 truncate">{item.label}</span>
                      {isActive && <ChevronRight size={13} className="text-white/80" />}
                    </button>
                  );
                })}
              </nav>

              {/* Sign Out Action */}
              <div className="mt-6 border-t border-line/50 pt-3">
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-medium text-danger hover:bg-danger/10 transition"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-danger/15 text-danger">
                    <LogOut size={13} />
                  </span>
                  <span>Sign out</span>
                </button>
              </div>
            </aside>

            {/* Content Pane */}
            <main className="p-4 sm:p-6 lg:p-8 overflow-y-auto">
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
              {section === "account" && (
                <AccountPanel profile={data.profile} onSave={save} saving={saving} />
              )}

              {/* Tab: Preferences */}
              {section === "preferences" && (
                <div className="space-y-6">
                  <PreferencesPanel profile={data.profile} onSave={save} saving={saving} />
                  <DashboardPrefsPanel />
                </div>
              )}

              {/* Tab: Notifications */}
              {section === "notifications" && (
                <NotificationsPanel data={data} onSave={save} saving={saving} />
              )}

              {/* Tab: Appearance */}
              {section === "appearance" && (
                <div className="space-y-6">
                  <AppearancePanel profile={data.profile} onSave={save} saving={saving} />
                  <IconsPanel />
                </div>
              )}

              {/* Tab: Security */}
              {section === "security" && (
                <SecurityPanel
                  profile={data.profile}
                  sessions={data.sessions}
                  onReload={load}
                />
              )}

              {/* Tab: Data & Storage */}
              {section === "data" && <DataStorage />}

              {/* Tab: Admin */}
              {section === "admin" && <AdminPanel data={data} />}

              {/* Tab: Credits */}
              {section === "credits" && <UsedReposView />}
            </main>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const SELECT =
  "rounded-xl border border-line bg-surface-muted/60 px-3 py-2 text-sm text-fg outline-none transition focus:border-accent focus:ring-1 focus:ring-accent";

// Home Page Worlds & Mood Settings
function DashboardPrefsPanel() {
  const [prefs, setPrefs] = useState<DashboardPrefs | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    fetch("/api/preferences/dashboard")
      .then((r) => (r.ok ? r.json() : DASHBOARD_DEFAULTS))
      .then(setPrefs)
      .catch(() => setPrefs(DASHBOARD_DEFAULTS));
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
      <MacCard title="Home page worlds" description="How the Home page's animated atmosphere behaves.">
        <div className="p-4 text-xs text-muted">Loading preferences...</div>
      </MacCard>
    );
  }

  return (
    <MacCard
      title="Home page & atmosphere"
      description="Animated worlds, motion, render quality and wallpaper info bar."
    >
      <MacRow
        label="Default mood"
        sub="Dynamic atmosphere according to the time of day or surprise rotation."
      >
        <select
          value={prefs.mood}
          onChange={(e) => change({ mood: e.target.value })}
          aria-label="Default mood"
          className={SELECT}
        >
          <option value={AUTO}>Auto (time of day)</option>
          <option value={SURPRISE}>Surprise me</option>
          {GROUPS.map((g) => (
            <optgroup key={g} label={g}>
              {WORLDS.filter((w) => w.group === g).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </MacRow>

      <MacRow
        label="Motion effects"
        sub="Full smooth transitions or reduced motion for low CPU load."
      >
        <select
          value={prefs.motion}
          onChange={(e) => change({ motion: e.target.value as DashboardPrefs["motion"] })}
          aria-label="Motion effects"
          className={SELECT}
        >
          <option value="full">Full (smooth 60fps)</option>
          <option value="reduced">Reduced (low energy)</option>
        </select>
      </MacRow>

      <MacRow
        label="Rendering quality"
        sub="Dynamic scaling step down if the Raspberry Pi 5 runs under high load."
      >
        <select
          value={prefs.quality}
          onChange={(e) => change({ quality: e.target.value as DashboardPrefs["quality"] })}
          aria-label="Rendering quality"
          className={SELECT}
        >
          <option value="auto">Auto (adaptive)</option>
          <option value="low">Low (minimal GPU)</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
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
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-line/60 bg-surface/50 p-3 text-accent">
          {PREVIEW_ICONS.map((name) => (
            <span
              key={name}
              title={name}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent transition hover:scale-105"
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
          brandPhotoUrl: form.get("brandPhotoUrl"),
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
        description="Sidebar logo monogram and personal profile portrait."
      >
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <PhotoPicker
            name="profilePhotoUrl"
            label="Logo photo"
            shownWhere="Displayed in the sidebar footer"
            defaultValue={profile.profilePhotoUrl || ""}
            initial={(profile.name || "?").charAt(0).toUpperCase()}
          />
          <PhotoPicker
            name="brandPhotoUrl"
            label="Profile portrait"
            shownWhere="Displayed in the sidebar header"
            emptyText="Default monogram"
            defaultValue={profile.brandPhotoUrl || ""}
            initial="P"
          />
        </div>
      </MacCard>

      <MacCard
        title="System account metadata"
        description="Created date and authorization privileges on this Raspberry Pi 5."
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
        description="Regional formatting applied to dates, financial amounts, and daily views."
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
            label="Currency"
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

  return (
    <form
      action={(form) =>
        onSave({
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
                defaultChecked={item.enabled}
                className="h-5 w-5 accent-[#34c759] cursor-pointer rounded"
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
        description="Light, Dark, and accent palette adjustments."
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
function SecurityPanel({
  profile,
  sessions,
  onReload,
}: {
  profile: Profile;
  sessions: Session[];
  onReload: () => void;
}) {
  const [message, setMessage] = useState("");

  async function password(form: FormData) {
    const response = await fetch("/api/settings/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: form.get("currentPassword"),
        newPassword: form.get("newPassword"),
      }),
    });
    const result = await response.json();
    setMessage(response.ok ? "Password changed successfully" : result.error);
  }

  return (
    <div className="space-y-6">
      {/* Password Reset */}
      <MacCard
        title="Password & account sign-in"
        description="Change dashboard password and enhance authentication."
      >
        <form action={password} className="p-4 space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <MacField
              label="Current password"
              name="currentPassword"
              type="password"
              required
            />
            <MacField
              label="New password"
              name="newPassword"
              type="password"
              required
              placeholder="At least 8 characters"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs font-medium text-muted">{message}</span>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent shadow-sm transition hover:opacity-90"
            >
              <KeyRound size={14} />
              Change Password
            </button>
          </div>
        </form>
      </MacCard>

      {/* Vault Password */}
      <VaultPasswordPanel />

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

      {/* Active Sessions */}
      <MacCard
        title="Active sessions & devices"
        description="Hardware endpoints authenticated to this personal dashboard."
      >
        {sessions.length === 0 ? (
          <div className="p-4 text-xs text-muted">No custom sessions recorded.</div>
        ) : (
          sessions.map((session) => (
            <MacRow
              key={session.id}
              label={session.device || "Dashboard Session (Desktop/Browser)"}
              sub={`Last active: ${formatDate(session.lastActiveAt)}`}
            >
              <button
                type="button"
                onClick={onReload}
                className="rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent-soft transition"
              >
                Refresh
              </button>
            </MacRow>
          ))
        )}
      </MacCard>
    </div>
  );
}

// Vault Password Panel
function VaultPasswordPanel() {
  const [state, setState] = useState<{
    set: boolean;
    blockedMinutes: number;
    webVault: string;
  } | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  async function load() {
    const [vp, st] = await Promise.all([
      fetch("/api/vault/view-password").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/vault/status").then((r) => (r.ok ? r.json() : null)),
    ]);
    if (vp) {
      setState({
        set: vp.set,
        blockedMinutes: vp.blockedMinutes,
        webVault: st?.webVault || "https://localhost:8443",
      });
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(form: HTMLFormElement) {
    const formData = new FormData(form);
    if (formData.get("next") !== formData.get("confirm")) {
      setMessage({ text: "The two new passwords don't match", ok: false });
      return;
    }
    const response = await fetch("/api/vault/view-password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current: formData.get("current") || undefined,
        next: formData.get("next"),
      }),
    });
    const result = await response.json().catch(() => ({}));
    setMessage(
      response.ok
        ? { text: state?.set ? "View password changed" : "View password set", ok: true }
        : { text: result.error || "Couldn't save", ok: false }
    );
    if (response.ok) {
      form.reset();
      load();
    }
  }

  return (
    <MacCard
      title="Password Vault credentials"
      description="View password asked before every reveal, copy, or export (stored only as an Argon2id hash)."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(e.currentTarget);
        }}
        className="p-4 space-y-4"
      >
        <div className="grid gap-3.5 sm:grid-cols-2">
          {state?.set && (
            <MacField
              label="Current view password"
              name="current"
              type="password"
              required
            />
          )}
          <MacField
            label={state?.set ? "New view password" : "View password"}
            name="next"
            type="password"
            required
            placeholder="At least 8 characters"
          />
          <MacField label="Repeat it" name="confirm" type="password" required />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span
            className={`text-xs ${
              message
                ? message.ok
                  ? "text-success"
                  : "text-danger"
                : "text-muted"
            }`}
          >
            {message?.text ??
              (state
                ? state.set
                  ? state.blockedMinutes
                    ? `Blocked for ${state.blockedMinutes} more minute(s) after 5 wrong tries.`
                    : "A view password is active."
                  : "Not set yet: vault cannot show credentials until set."
                : "")}
          </span>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-accent shadow-sm transition hover:opacity-90"
          >
            <LockKeyhole size={14} />
            {state?.set ? "Change View Password" : "Set View Password"}
          </button>
        </div>
      </form>

      <div className="border-t border-line/60 bg-surface-muted/20 p-4">
        <a
          href={state?.webVault || "https://localhost:8443"}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between text-xs text-muted hover:text-fg transition"
        >
          <span>
            <span className="font-semibold text-fg block">Open Vaultwarden Web Vault</span>
            Emergency Access, master password, and two-step sign in.
          </span>
          <ChevronRight size={15} />
        </a>
      </div>
    </MacCard>
  );
}

// Admin Panel
function AdminPanel({ data }: { data: SettingsData }) {
  return (
    <div className="space-y-6">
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
              {user.id !== data.profile.id && <ResetAdmin target={user} />}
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
        title="Hardware & service telemetry"
        description="Database, authentication and runtime service status."
      >
        <div className="grid gap-3.5 p-4 sm:grid-cols-3">
          <StatusCard label="PostgreSQL Database" value="Connected" state="good" />
          <StatusCard label="NextAuth Session" value="Active" state="good" />
          <StatusCard label="Vaultwarden Stack" value="Available" state="good" />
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
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
