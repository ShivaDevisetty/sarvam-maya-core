"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Segmented } from "@/components/ui/Segmented";
import { MacCard, MacField, MacRow, MacSaveButton, MacSelect, MacToggle, UnavailableRow } from "@/components/settings/MacControls";
import { Globe } from "@/components/icons/lucide";
import { NUMBER_FORMATS, formatAmount, formatPercent, type DisplayPrefs } from "@/lib/display";

// Region, formatting and accessibility, shared by Settings (the admin's) and a member's Account (ADR 0028). `own`: saved
// through /api/account, the account's own route, instead of the admin's settings routes.
export type RegionProfile = { country: string | null; timezone: string; currency: string; dateFormat: string; timeFormat: string };

export const SELECT =
  "rounded-[15px] bg-surface-muted px-4 py-3 text-sm text-fg outline-none transition focus:ring-2 focus:ring-accent";

// How every page shows numbers and motion (lib/display.ts): each change saves at once, then the page
// refreshes so every module and Budget pick it up. If the save fails the previous setting is put back.
function useDisplaySettings(own: boolean) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<DisplayPrefs | null>(null);
  const [status, setStatus] = useState("");
  useEffect(() => {
    fetch(own ? "/api/account" : "/api/preferences/display").then((r) => (r.ok ? r.json() : null)).then((p) => p && setPrefs(own ? p.display : p)).catch(() => setStatus("Could not load these settings."));
  }, [own]);
  async function change(patch: Partial<DisplayPrefs>) {
    if (!prefs) return;
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    setStatus("Saving...");
    const res = await fetch(own ? "/api/account" : "/api/preferences/display", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(own ? { display: patch } : patch) }).catch(() => null);
    if (res?.ok) {
      const saved = await res.json();
      setPrefs(own ? saved.display : saved);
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
export function FormattingPanel({ own = false }: { own?: boolean }) {
  const { prefs, status, change } = useDisplaySettings(own);
  if (!prefs) return null;
  return (
    <MacCard title="Formatting" description="How every page writes amounts, percentages and weeks. Budget follows it too.">
      <MacRow label="Number format" sub={`For example ${formatAmount(123456.5, "$", prefs, { currency: "USD" })}`}>
        <select value={prefs.numberFormat} onChange={(e) => change({ numberFormat: e.target.value as DisplayPrefs["numberFormat"] })} aria-label="Number format" className={`${SELECT} w-40 sm:w-auto`}>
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
      <MacRow label="Text direction" sub="Right to left lays every page out for reading in Arabic, Hebrew, Persian or Urdu. Charts and the calendar grid keep their axes.">
        <select value={prefs.direction} onChange={(e) => change({ direction: e.target.value as DisplayPrefs["direction"] })} aria-label="Text direction" className={SELECT}>
          <option value="ltr">Left to right</option>
          <option value="rtl">Right to left</option>
        </select>
      </MacRow>
      {status && <div className="bg-surface-muted/30 px-4 py-2 text-end text-xs text-accent">{status}</div>}
    </MacCard>
  );
}

// Sarvix's style settings that change how the whole app looks and moves.
export function AccessibilityPanel({ own = false }: { own?: boolean }) {
  const { prefs, status, change } = useDisplaySettings(own);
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
      {status && <div className="bg-surface-muted/30 px-4 py-2 text-end text-xs text-accent">{status}</div>}
    </MacCard>
  );
}

const TIMEZONES = ["Asia/Kolkata", "UTC", "America/New_York", "Europe/London", "Asia/Singapore"];

// Region & formats › Region: country, time zone, currency, date and time formats.
export function RegionPanel({
  profile,
  onSave,
  saving,
}: {
  profile: RegionProfile;
  onSave: (payload: Record<string, unknown>) => void;
  saving: boolean;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault(); // not `action`, which empties the form back to what was loaded even when the save fails
        const form = new FormData(event.currentTarget);
        onSave({
          country: form.get("country"),
          timezone: form.get("timezone"),
          currency: form.get("currency"),
          dateFormat: form.get("dateFormat"),
          timeFormat: form.get("timeFormat"),
        });
      }}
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
            options={TIMEZONES.includes(profile.timezone) ? TIMEZONES : [profile.timezone, ...TIMEZONES]} // one set elsewhere stays, not replaced by the first on the list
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

// Region & Formats › Language: one language for now (Planned Features: More languages).
export function LanguagePanel() {
  return (
    <MacCard title="Language">
      <UnavailableRow icon={Globe} title="App language" reason="English only for now" />
    </MacCard>
  );
}
