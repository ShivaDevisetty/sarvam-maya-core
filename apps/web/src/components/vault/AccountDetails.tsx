"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { AppIcon } from "@/components/icons/AppIcon";
import type { Action } from "./ActionDialog";
import { ACTION_LABELS, ago, daysSince, POLICY_LABEL, shortDate, shortTime, type Details } from "./api";
import s from "./vault.module.css";

const TABS = ["Overview", "Details", "Activities", "Versions"] as const;
type TabType = (typeof TABS)[number];

function Ring({ value, tone }: { value: string; tone: string }) {
  return (
    <div className={s.ring} style={{ borderColor: tone }}>
      <span className="text-[28px] font-bold leading-none text-fg">{value}</span>
      <span className="mt-1 text-xs text-muted">Days ago</span>
    </div>
  );
}

export function AccountDetails({
  d,
  onClose,
  onAction,
  onEdit,
}: {
  d: Details;
  webVault?: string;
  onClose: () => void;
  onAction: (a: Action) => void;
  onEdit: () => void;
}) {
  const [tab, setTab] = useState<TabType>("Overview");
  const a = d.account;
  const age = daysSince(a.lastChanged);
  const risk = a.risk?.level;

  const props: [string, string, boolean?][] = [
    ["Name", a.name],
    ["Username", a.username],
    ["Address", a.uri ?? "—"],
    ["Type", a.type],
    ["Collection", a.collection ?? "—"],
    ["Two-step verification", a.twofaEnabled ? `On · ${a.twofaTypes.join(", ")}` : "Off"],
    ["Change every", POLICY_LABEL[a.policy] ?? a.policy],
    ["Description", a.notes || "—"],
    ["Created", shortDate(a.created)],
    ["Item ID", a.id, true],
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6 p-6 sm:p-7">
      {/* Top Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-fg [overflow-wrap:anywhere]">
            {a.username} on {a.host ?? a.name}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Type: <b className="font-semibold text-fg">{a.type}</b></span>
            <span>·</span>
            <span>Collection: <b className="font-semibold text-fg">{a.collection ?? "—"}</b></span>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close details"
          onClick={onClose}
          className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-fg"
        >
          <AppIcon name="close" size={18} />
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<TabType>
          label="Account section"
          value={tab}
          onChange={setTab}
          options={TABS.map((t) => ({ value: t, label: t }))}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-on-accent transition-transform active:scale-95"
            onClick={() => onAction({ kind: "show", account: a })}
          >
            <AppIcon name="eye" size={14} />
            <span>Show</span>
          </button>
          <button
            type="button"
            className={s.btnGhost}
            onClick={() => onAction({ kind: "copy", account: a })}
          >
            <AppIcon name="copy" size={14} />
            <span>Copy</span>
          </button>
          <button type="button" className={s.btnGhost} onClick={onEdit}>
            <AppIcon name="edit" size={14} />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {/* Tab Panels */}
      {tab === "Overview" && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
          <div className="flex flex-col gap-4">
            <div className={s.card}>
              <div className="flex items-center justify-between text-sm font-semibold text-fg">
                <span>Compliance Status</span>
                <span className={`text-xs font-semibold ${a.due ? s.orange : s.green}`}>
                  {a.policy === "never" ? "No policy" : a.due ? "Change due" : "Compliant"}
                </span>
              </div>
              <div className="flex items-center gap-5 pt-1">
                <Ring value={String(age)} tone={a.due ? "var(--pv-orange)" : "var(--pv-green)"} />
                <div className="flex flex-col gap-1.5 text-xs text-muted">
                  <span className="text-fg font-medium">Changed by {d.changedBy ?? "Admin"}</span>
                  <span>{shortDate(a.lastChanged)} {shortTime(a.lastChanged)}</span>
                  <span>Policy: {a.policy === "never" ? "Never change" : `Every ${a.policy} days`}</span>
                  <button
                    type="button"
                    className="mt-1 self-start rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-fg hover:bg-container hover:text-on-container transition-colors"
                    onClick={() => onAction({ kind: "change", account: a })}
                  >
                    Change password
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className={s.card}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-fg">Security &amp; Risk</span>
                <span className={`${s.badge} ${risk ? s[risk] : s.unknown}`}>
                  {risk ?? "Not scored"}
                </span>
              </div>
              {a.risk?.reasons.map((r) => (
                <div key={r} className="flex items-baseline gap-2 text-xs text-muted">
                  <span className={`${s.dot} ${a.risk?.level === "High" ? s.red : s.orange}`} />
                  <span>{r}</span>
                </div>
              ))}
              {a.risk && !a.risk.reasons.length && (
                <div className="text-xs font-medium text-success">Strong, unique password with two-step enabled.</div>
              )}
              {a.risk && <div className="text-xs text-muted">Strength: {a.risk.strength}</div>}
            </div>

            <div className={s.card}>
              <div className="text-sm font-semibold text-fg">Recent Activity</div>
              <div className="flex flex-col gap-2">
                {d.activities.slice(0, 4).map((x) => (
                  <div key={x.id} className="grid grid-cols-[68px_minmax(0,1fr)] gap-2.5 text-xs">
                    <span className="text-muted">{ago(x.at)}</span>
                    <span className={s.timeline}>
                      <b className="font-semibold text-fg">{x.by}</b>: {ACTION_LABELS[x.action] ?? x.action}
                    </span>
                  </div>
                ))}
                {!d.activities.length && <div className="text-xs text-muted">No recent activity.</div>}
              </div>
            </div>
          </div>

          <div className={s.card}>
            <div className="text-sm font-semibold text-fg">Last Access</div>
            {d.lastAccess ? (
              <div className="flex flex-col gap-1 text-xs text-muted">
                <span className="text-fg font-medium">Accessed by {d.lastAccess.by}</span>
                <span>{shortDate(d.lastAccess.at)} {shortTime(d.lastAccess.at)}</span>
                <span className="text-muted">{ACTION_LABELS[d.lastAccess.action]}</span>
              </div>
            ) : (
              <div className="text-xs text-muted">Not opened from dashboard yet.</div>
            )}
          </div>
        </div>
      )}

      {tab === "Details" && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="flex flex-col">
            <div className="pb-3 text-sm font-semibold text-fg border-b border-line">
              Account Properties
            </div>
            {props.map(([label, value, mono]) => (
              <div key={label} className="flex flex-col gap-1 py-3 border-b border-line/60">
                <span className="text-xs text-muted">{label}</span>
                <span
                  className={`text-sm text-fg [overflow-wrap:anywhere] ${
                    mono ? `${s.mono} text-xs` : ""
                  } ${label === "Two-step verification" && !a.twofaEnabled ? s.red : ""}`}
                >
                  {value}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-4">
            <div className="pb-3 text-sm font-semibold text-fg border-b border-line">
              Backup Codes &amp; Attachments
            </div>
            {a.attachments.map((f) => (
              <div key={f.id} className="flex items-center gap-3 rounded-card bg-surface-muted p-4">
                <span className="text-accent">
                  <AppIcon name="document" size={24} />
                </span>
                <div className="flex min-w-0 grow flex-col">
                  <span className="text-sm font-semibold text-fg truncate">{f.fileName}</span>
                  <span className="text-xs text-muted">{f.sizeName}</span>
                </div>
                <button
                  type="button"
                  className={s.btnGhost}
                  onClick={() => onAction({ kind: "file", account: a, attachment: f })}
                >
                  Open
                </button>
              </div>
            ))}
            {!a.attachments.length && (
              <div className="text-xs text-muted">No backup codes or files attached.</div>
            )}
            <div className="text-xs text-muted">
              Attachments are encrypted with your zero-knowledge master key and stored in the database.
            </div>
          </div>
        </div>
      )}

      {tab === "Activities" && (
        <div className="flex flex-col gap-3">
          <div className="text-xs text-muted">
            All secret reveal, copy, change and file access activities are logged for auditing.
          </div>
          <div className={`${s.box} overflow-x-auto`}>
            <div className={`${s.thead} grid min-w-[560px] grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.4fr)] gap-3 px-5 py-3`}>
              <span>Time</span>
              <span>User</span>
              <span>Action</span>
              <span>Reason</span>
            </div>
            {d.activities.map((x) => (
              <div
                key={x.id}
                className={`${s.row} grid min-w-[560px] grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.4fr)] gap-3 px-5 py-3 text-xs`}
              >
                <span className="text-muted">{shortDate(x.at)} {shortTime(x.at)}</span>
                <span className="font-medium text-fg">{x.by}</span>
                <span>{ACTION_LABELS[x.action] ?? x.action}</span>
                <span className="text-muted">{[x.reason, x.note].filter(Boolean).join(" · ") || "—"}</span>
              </div>
            ))}
            {!d.activities.length && <div className="p-8 text-center text-xs text-muted">No activity records found.</div>}
          </div>
        </div>
      )}

      {tab === "Versions" && (
        <div className="flex flex-col gap-3">
          <div className="text-xs text-muted">
            Retains the last 5 previous passwords for each account. Viewing previous versions requires your view password.
          </div>
          <div className={`${s.box} overflow-x-auto`}>
            <div className={`${s.thead} grid min-w-[520px] grid-cols-[minmax(0,1.1fr)_minmax(0,0.6fr)_minmax(0,1fr)_130px] gap-3 px-5 py-3`}>
              <span>Date</span>
              <span>Time</span>
              <span>Modified By</span>
              <span className="text-right">Actions</span>
            </div>
            {d.versions.map((v) => (
              <div
                key={v.version}
                className={`${s.row} grid min-w-[520px] grid-cols-[minmax(0,1.1fr)_minmax(0,0.6fr)_minmax(0,1fr)_130px] items-center gap-3 px-5 py-3 text-xs`}
              >
                <span>
                  {shortDate(v.setAt)}{" "}
                  {v.version === "current" && (
                    <span className="ml-1 rounded-full bg-container text-on-container px-2 py-0.5 text-[10px] font-bold">
                      Current
                    </span>
                  )}
                </span>
                <span className="text-muted">{shortTime(v.setAt)}</span>
                <span className="font-medium text-fg">{v.by ?? "—"}</span>
                <span className="flex justify-end gap-3">
                  <button
                    type="button"
                    className="text-accent hover:underline font-semibold"
                    onClick={() =>
                      onAction({
                        kind: "show",
                        account: a,
                        version: v.version,
                        versionLabel: v.version === "current" ? undefined : `${v.label} · set ${shortDate(v.setAt)}`,
                      })
                    }
                  >
                    Show
                  </button>
                  <button
                    type="button"
                    className="text-accent hover:underline font-semibold"
                    onClick={() => onAction({ kind: "copy", account: a, version: v.version })}
                  >
                    Copy
                  </button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
