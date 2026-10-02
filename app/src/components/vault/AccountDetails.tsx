"use client";

import { useState } from "react";
import type { Action } from "./ActionDialog";
import { ACTION_LABELS, ago, daysSince, POLICY_LABEL, shortDate, shortTime, type Details } from "./api";
import s from "./vault.module.css";

const TABS = ["Overview", "Details", "Activities", "Versions"] as const;
const Lock = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--pv-muted)" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;

function Ring({ value, tone }: { value: string; tone: string }) {
  return <div className={s.ring} style={{ borderColor: tone }}><span className="text-[28px] font-semibold leading-none">{value}</span><span className={`text-xs ${s.muted}`}>{value === "–" ? "Never" : "Days ago"}</span></div>;
}

export function AccountDetails({ d, webVault, onClose, onAction, onCheckin, onVerify, onEdit }: {
  d: Details; webVault: string; onClose: () => void; onAction: (a: Action) => void; onCheckin: (force: boolean) => void; onVerify: () => void; onEdit: () => void;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const a = d.account;
  const blocked = !!a.checkout && !a.checkout.byMe;
  const age = daysSince(a.lastChanged);
  const risk = a.risk?.level;
  const vwLink = `${webVault.replace(/\/$/, "")}/#/vault?itemId=${encodeURIComponent(a.id)}`;
  const props: [string, string, boolean?][] = [
    ["Name", a.name], ["Username", a.username], ["Address", a.uri ?? "—"], ["Type", a.type], ["Collection", a.collection ?? "—"],
    ["Two-step verification", a.twofaEnabled ? `On · ${a.twofaTypes.join(", ")}` : "Off"], ["Change every", POLICY_LABEL[a.policy] ?? a.policy],
    ["Description", a.notes || "—"], ["Created", shortDate(a.created)], ["Vaultwarden item ID", a.id, true],
  ];

  return (
    <div className="flex min-w-0 flex-col gap-3.5 px-6 py-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="m-0 text-[21px] font-medium [overflow-wrap:anywhere]">{a.username} On {a.host ?? a.name}</h2>
        <button type="button" aria-label="Close details" onClick={onClose} className={`h-9 w-9 shrink-0 text-2xl ${s.muted}`}>×</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`flex items-center gap-2 ${s.muted}`}>
          {a.checkout && <Lock />}
          Type: <b className="font-semibold" style={{ color: "var(--pv-text)" }}>{a.type}</b> · Collection: <b className="font-semibold" style={{ color: "var(--pv-text)" }}>{a.collection ?? "—"}</b>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={s.btn} disabled={blocked} onClick={() => onAction({ kind: "show", account: a })}>Show</button>
          <button type="button" className={s.btn} disabled={blocked} onClick={() => onAction({ kind: "copy", account: a })}>Copy</button>
          {!a.checkout && <button type="button" className={s.btnOutline} onClick={() => onAction({ kind: "checkout", account: a })}>Check-out</button>}
          {a.checkout?.byMe && <button type="button" className={s.btnOutline} onClick={() => onCheckin(false)}>Check-in</button>}
          {blocked && <button type="button" className={s.btnOutline} onClick={() => onCheckin(true)}>Force check-in</button>}
          {a.uri && <a className={s.btnOutline} href={a.uri} target="_blank" rel="noopener noreferrer">Connect</a>}
          <button type="button" className={s.btnGhost} disabled={blocked} onClick={onEdit}>Edit</button>
          <a className={s.btnGhost} href={vwLink} target="_blank" rel="noopener noreferrer">Open in Vaultwarden</a>
        </div>
      </div>

      <div role="tablist" className="flex gap-1" style={{ borderBottom: "1px solid var(--pv-line)" }}>
        {TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={`${s.tab} ${tab === t ? s.tabOn : ""}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {a.checkout && (
        <div className={`${s.box} flex items-center gap-2.5 px-3.5 py-2.5`}>
          <Lock />This account is checked-out by {a.checkout.byMe ? "you" : a.checkout.by} since {ago(a.checkout.at)}
          {blocked && <span className={s.muted}>· Show, Copy, Change and Edit are blocked until it is checked in.</span>}
        </div>
      )}

      {tab === "Overview" && (
        <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.6fr)]">
          <div className="flex flex-col gap-3.5">
            <div className={s.card}>
              <div className="text-base font-semibold">Compliance Status <span className={`text-sm font-medium ${a.due ? s.orange : s.green}`}>{a.policy === "never" ? "No policy" : a.due ? "Change due" : "Compliant"}</span></div>
              <div className="flex items-center gap-4">
                <Ring value={String(age)} tone={a.due ? "var(--pv-orange)" : "var(--pv-green)"} />
                <div className={`flex flex-col gap-1.5 text-[13px] ${s.body}`}>
                  <span>Changed by {d.changedBy ?? "Vaultwarden"}</span>
                  <span>{shortDate(a.lastChanged)} {shortTime(a.lastChanged)}</span>
                  <span className={s.muted}>Policy: {a.policy === "never" ? "never change" : `every ${a.policy} days`}</span>
                  <button type="button" className={s.btnOutline} style={{ height: 30, fontSize: 13, alignSelf: "flex-start" }} disabled={blocked} onClick={() => onAction({ kind: "change", account: a })}>Change</button>
                </div>
              </div>
            </div>
            <div className={s.card}>
              <div className="text-base font-semibold">Last Verified</div>
              <div className="flex items-center gap-4">
                <Ring value={d.verified ? String(daysSince(d.verified.at)) : "–"} tone={d.verified ? "var(--pv-green)" : "var(--pv-field)"} />
                <div className={`flex flex-col gap-1.5 text-[13px] ${s.body}`}>
                  <span>{d.verified ? `Verified by ${d.verified.by ?? "—"} on ${shortDate(d.verified.at)}` : "Not verified yet. Log in once with the stored password, then press Verify."}</span>
                  <button type="button" className={s.btnOutline} style={{ height: 30, fontSize: 13, alignSelf: "flex-start" }} onClick={onVerify}>Verify</button>
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3.5">
            <div className={s.card} style={{ gap: 10 }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-semibold">Risk level</span>
                <span className={`${s.badge} ${risk ? s[risk] : s.unknown}`}>{risk ?? "Not scored"}</span>
              </div>
              {a.risk?.reasons.map((r) => <div key={r} className="flex items-baseline gap-2"><span className={`${s.dot} ${a.risk?.level === "High" ? s.red : s.orange}`} />{r}</div>)}
              {a.risk && !a.risk.reasons.length && <div className={s.green}>Strong, unique password with two-step on.</div>}
              {a.risk && <div className={`text-[13px] ${s.muted}`}>Password strength: {a.risk.strength}</div>}
            </div>
            <div className={s.card} style={{ gap: 4 }}>
              <div className="mb-1.5 text-base font-semibold">Activities <span className={`text-[13px] font-normal ${s.muted}`}>(Last 5)</span></div>
              {d.activities.slice(0, 5).map((x) => (
                <div key={x.id} className="grid grid-cols-[76px_minmax(0,1fr)] gap-3 py-1.5 text-[13px]">
                  <span className={`text-right ${s.muted}`}>{ago(x.at)}</span>
                  <span className={s.timeline}><b className="font-semibold">{x.by}</b><br />{ACTION_LABELS[x.action] ?? x.action}</span>
                </div>
              ))}
              {!d.activities.length && <div className={s.muted}>Nothing yet.</div>}
            </div>
          </div>
          <div className={s.card} style={{ gap: 8 }}>
            <div className="text-base font-semibold">Last Access</div>
            {d.lastAccess ? <><div>by {d.lastAccess.by}</div><div className={`text-[13px] ${s.muted}`}>{shortDate(d.lastAccess.at)} {shortTime(d.lastAccess.at)}<br />{ACTION_LABELS[d.lastAccess.action]}</div></> : <div className={s.muted}>Not opened from the dashboard yet.</div>}
          </div>
        </div>
      )}

      {tab === "Details" && (
        <div className="grid items-start gap-7 lg:grid-cols-2">
          <div className="flex flex-col">
            <div className="pb-2 text-base font-semibold" style={{ borderBottom: "1px solid var(--pv-line)" }}>Account Properties</div>
            {props.map(([label, value, mono]) => (
              <div key={label} className="flex flex-col gap-1 py-3" style={{ borderBottom: "1px solid var(--pv-line-soft)" }}>
                <span className={`text-[13px] ${s.muted}`}>{label}</span>
                <span className={`text-[15px] [overflow-wrap:anywhere] ${mono ? `${s.mono} text-[13px]` : ""} ${label === "Two-step verification" && !a.twofaEnabled ? s.red : ""}`}>{value}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2.5">
            <div className="pb-2 text-base font-semibold" style={{ borderBottom: "1px solid var(--pv-line)" }}>Backup codes</div>
            {a.attachments.map((f) => (
              <div key={f.id} className={`${s.box} flex items-center gap-3 px-3.5 py-3`}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--pv-blue)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /></svg>
                <div className="flex min-w-0 grow flex-col gap-0.5">
                  <span className="text-sm font-semibold [overflow-wrap:anywhere]">{f.fileName}</span>
                  <span className={`text-xs ${s.muted}`}>{f.sizeName}</span>
                  <span className={`text-xs font-medium ${s.orange}`}>Vaultwarden attachment · needs view password</span>
                </div>
                <button type="button" className={s.btnOutline} style={{ height: 32, fontSize: 13 }} disabled={blocked} onClick={() => onAction({ kind: "file", account: a, attachment: f })}>Open</button>
              </div>
            ))}
            {!a.attachments.length && <div className={s.muted}>No backup codes file attached.</div>}
            <div className={`text-[13px] ${s.muted}`}>Stored encrypted as a Vaultwarden attachment. A locked shortcut appears in Files › Documents › Vault.</div>
          </div>
        </div>
      )}

      {tab === "Activities" && (
        <>
          <div className={`text-[13px] ${s.muted}`}>Reasons are saved by Pi-Dashboard. Vaultwarden&apos;s own event log only records that the item was opened.</div>
          <div className={`${s.box} overflow-x-auto`}>
            <div className={`${s.thead} grid min-w-[560px] grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.4fr)] gap-3 px-3.5 py-2.5`}><span>Time</span><span>User</span><span>Action</span><span>Reason</span></div>
            {d.activities.map((x) => (
              <div key={x.id} className={`${s.row} grid min-w-[560px] grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.4fr)] gap-3 px-3.5 py-2.5`}>
                <span className={s.muted}>{shortDate(x.at)} {shortTime(x.at)}</span><span>{x.by}</span><span>{ACTION_LABELS[x.action] ?? x.action}</span>
                <span className={s.muted}>{[x.reason, x.note].filter(Boolean).join(" · ") || "—"}</span>
              </div>
            ))}
            {!d.activities.length && <div className={`p-6 text-center ${s.muted}`}>No activity yet.</div>}
          </div>
        </>
      )}

      {tab === "Versions" && (
        <>
          <div className={`text-[13px] ${s.muted}`}>Vaultwarden keeps the last 5 old passwords for each item. Showing an old version needs the view password.</div>
          <div className={`${s.box} overflow-x-auto`}>
            <div className={`${s.thead} grid min-w-[520px] grid-cols-[minmax(0,1.1fr)_minmax(0,0.6fr)_minmax(0,1fr)_130px] gap-3 px-3.5 py-2.5`}><span>Date</span><span>Time</span><span>Modified by</span><span /></div>
            {d.versions.map((v) => (
              <div key={v.version} className={`${s.row} grid min-w-[520px] grid-cols-[minmax(0,1.1fr)_minmax(0,0.6fr)_minmax(0,1fr)_130px] items-center gap-3 px-3.5 py-2`}>
                <span>{shortDate(v.setAt)} {v.version === "current" && <span className={`text-xs font-semibold ${s.green}`}>Current</span>}</span>
                <span>{shortTime(v.setAt)}</span><span>{v.by ?? "—"}</span>
                <span className="flex justify-end gap-3.5">
                  <button type="button" className={s.link} disabled={blocked} onClick={() => onAction({ kind: "show", account: a, version: v.version, versionLabel: v.version === "current" ? undefined : `${v.label} · set ${shortDate(v.setAt)}` })}>Show</button>
                  <button type="button" className={s.link} disabled={blocked} onClick={() => onAction({ kind: "copy", account: a, version: v.version })}>Copy</button>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
