"use client";

import { HardDrive, RefreshCw } from "@/components/icons/lucide";
import { cronIsLate } from "@/lib/admins";
import { capacityLevel, MAX_USERS } from "@/lib/invitesCore";
import { dateLocale, hour12 } from "@/lib/displayState";

export const CAPACITY_STYLES = {
  ok: "bg-tint-mint text-fg",
  warning: "bg-tint-yellow text-fg",
  full: "bg-danger text-white",
};

type Props = {
  activeUsers: number;
  totalUsers: number;
  storage: { mb: number; maxMb: number; percent: number };
  crons: Record<"daily" | "recurring" | "autopay" | "idexpiry" | "reminders", string | null>;
  loading: boolean;
  onRefresh: () => void;
};

// Admin only: it lives in Settings, which the settings layout keeps from members. It is drawn only from a successful read
// of the database, so the badge means Neon answered just now. An inactive account still holds a place, so the colour
// follows all accounts.
export function SystemHealthMeter({ activeUsers, totalUsers, storage, crons, loading, onRefresh }: Props) {
  const inactive = totalUsers - activeUsers;
  const now = Date.now();
  const when = (at: string) => new Date(at).toLocaleString(dateLocale(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: hour12() });
  return (
    <div className="rounded-card bg-surface p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-tint-peach text-fg">
            <HardDrive size={18} />
          </span>
          <div>
            <h3 className="text-base font-bold text-fg">System Health</h3>
            <p className="text-xs text-muted">Accounts and database use against the free plans.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="hit inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3.5 py-1.5 text-xs font-semibold text-muted hover:text-fg transition-colors"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <span className={`rounded-full px-4 py-2 text-sm font-bold ${CAPACITY_STYLES[capacityLevel(totalUsers)]}`}>
          Active Users: {activeUsers} / {MAX_USERS} Total
        </span>
        <span className="rounded-full bg-container px-4 py-2 text-sm font-bold text-on-container">Database Connected</span>
      </div>
      {inactive > 0 && <p className="mt-2 text-xs text-muted">{inactive} inactive {inactive === 1 ? "account holds" : "accounts hold"} a place until deleted.</p>}

      <div className="mt-6">
        <div className="flex items-baseline justify-between text-xs font-semibold">
          <span className="text-fg">
            Postgres Storage: <span className="text-base font-bold tabular-nums text-accent">~{storage.mb} MB</span> / {storage.maxMb} MB
          </span>
          <span className="tabular-nums text-muted">{storage.percent}% used</span>
        </div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-surface-muted">
          <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${Math.max(2, storage.percent)}%` }} />
        </div>
      </div>

      <dl className="mt-6 grid gap-2 text-xs sm:grid-cols-2">
        {/* Scheduled jobs: the daily runner's four, and the evening reminder runs (a GitHub schedule) */}
        {([["Bill alerts", crons.recurring], ["Auto Pay", crons.autopay], ["My IDs alerts", crons.idexpiry], ["Daily cleanup", crons.daily], ["Evening reminders", crons.reminders]] as const).map(([label, at]) => (
          <div key={label} className="flex items-center justify-between gap-2 rounded-2xl bg-surface-muted px-3 py-2">
            <dt className="font-semibold text-fg">{label}</dt>
            <dd className={cronIsLate(at, now) ? "font-semibold text-danger" : "text-muted"}>{at ? `Last ran ${when(at)}` : "Hasn't run yet"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
