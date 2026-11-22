"use client";

import { useEffect, useState } from "react";
import { KeyRound } from "@/components/icons/lucide";
import { MacCard, MacField, useInSettingsPanel } from "@/components/settings/MacControls";
import { VIEW_PASSWORD_MIN, viewPasswordProblems } from "@/lib/vault/viewPassword";

// Settings › Security, admin only (the Vault is the admin's): the view password that the Vault asks for before it
// shows, copies, changes or exports a password. It's separate from the sign-in and master passwords. Everything goes
// through /api/vault/view-password (GET status, PUT set or change), which stores only a bcrypt hash, never logs it and
// counts wrong current passwords: five wrong block it for five minutes. The card never shows a password back.
const EMPTY = { current: "", next: "", confirm: "" };
type Status = { set: boolean; blockedMinutes: number };

export function ViewPasswordCard() {
  const inPanel = useInSettingsPanel();
  const [status, setStatus] = useState<Status | null>(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [formKey, setFormKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  async function load() {
    setLoadError("");
    const res = await fetch("/api/vault/view-password", { cache: "no-store" }).catch(() => null);
    if (res?.status === 401) return setLoadError("Your session ended. Sign in again to change it.");
    if (!res?.ok) return setLoadError("Couldn't check the view password. Try again.");
    setStatus(await res.json());
  }
  useEffect(() => { void load(); }, []);

  const changing = !!status?.set;
  const blocked = (status?.blockedMinutes ?? 0) > 0;
  const problems = viewPasswordProblems(form, changing);
  const set = (key: keyof typeof EMPTY) => (value: string) => { setMessage(null); setForm((f) => ({ ...f, [key]: value })); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/vault/view-password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changing ? { current: form.current, next: form.next } : { next: form.next }),
    }).catch(() => null);
    setSaving(false);
    if (!res) return setMessage({ text: "Couldn't reach the site. Check your connection and try again.", ok: false });
    if (res.status === 401) return setMessage({ text: "Your session ended. Sign in again, then change it.", ok: false });
    const body: { error?: string } = await res.json().catch(() => ({}));
    if (!res.ok) {
      // The route's own words (a wrong current password and the tries left, or the five-minute block).
      setMessage({ text: body.error ?? "Couldn't save the view password. Try again.", ok: false });
      if (res.status === 403) void load(); // a block shows at once
      return;
    }
    setForm(EMPTY);
    setFormKey((k) => k + 1); // the fields keep their own text, so a new key empties them
    setStatus({ set: true, blockedMinutes: 0 });
    setMessage({ text: changing ? "View password changed." : "View password set. Show, copy and export in the Vault now ask for it.", ok: true });
  }

  const pad = inPanel ? "px-5 py-3 sm:px-10" : "p-4";
  return (
    <MacCard title="View password" description="Asked before the Vault shows, copies, changes or exports a password. It's separate from your sign-in and master passwords.">
      {loadError ? (
        <div className={`${pad} flex flex-wrap items-center justify-between gap-3`}>
          <p role="alert" className="text-sm text-danger">{loadError}</p>
          <button type="button" onClick={() => void load()} className="rounded-full bg-container/60 px-4 py-2 text-sm font-semibold text-on-container">Try again</button>
        </div>
      ) : !status ? (
        <p className={`${pad} text-sm text-muted`}>Checking…</p>
      ) : (
        <form key={formKey} onSubmit={submit} className={`space-y-4 ${pad}`}>
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ${changing ? "bg-container text-on-container" : "bg-tint-peach text-fg"}`}>
              {changing ? "Set" : "Not set yet"}
            </span>
            <span className="text-muted">{changing ? "Enter the current one to change it." : "Set one to use show, copy, change and export in the Vault."}</span>
          </p>
          {blocked && (
            <p role="alert" className="rounded-2xl bg-tint-pink p-3 text-sm font-medium text-fg">
              Too many wrong view passwords. Try again in {status.blockedMinutes} minute{status.blockedMinutes === 1 ? "" : "s"}.
            </p>
          )}
          {changing && (
            <MacField label="Current view password" name="viewCurrent" type="password" autoComplete="current-password" required disabled={blocked} onChange={set("current")} />
          )}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <MacField label={changing ? "New view password" : "View password"} name="viewNext" type="password" autoComplete="new-password" required disabled={blocked}
                placeholder={`At least ${VIEW_PASSWORD_MIN} characters`} onChange={set("next")} />
              {problems.next && <p role="alert" className="mt-1 text-xs font-medium text-danger">{problems.next}</p>}
            </div>
            <div>
              <MacField label="Type it again" name="viewConfirm" type="password" autoComplete="new-password" required disabled={blocked} onChange={set("confirm")} />
              {problems.confirm && <p role="alert" className="mt-1 text-xs font-medium text-danger">{problems.confirm}</p>}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span role="status" className={`text-xs font-medium ${message?.ok === false ? "text-danger" : "text-muted"}`}>{message?.text}</span>
            <button type="submit" disabled={blocked || !problems.ready || saving}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
              <KeyRound size={14} />
              {saving ? "Saving…" : changing ? "Change view password" : "Set view password"}
            </button>
          </div>
        </form>
      )}
    </MacCard>
  );
}
