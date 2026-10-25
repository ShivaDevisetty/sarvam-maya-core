"use client";

import { useState } from "react";

// Settings > Admin & system: reset the other admin's password (they are locked out). Password re-entry + the
// other admin's name typed exactly.
export function ResetAdmin({ target }: { target: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ password: "", newPassword: "", confirm: "" });
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((cur) => ({ ...cur, [k]: e.target.value }));
  const field = "rounded-card border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent";

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const res = await fetch("/api/admins/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetId: target.id, ...v }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMessage({ text: data.error || "Couldn't reset", ok: false }); setV((cur) => ({ ...cur, password: "" })); return; }
    setMessage({ text: `${target.name}'s password was reset. Give them the new one and ask them to change it.`, ok: true });
    setV({ password: "", newPassword: "", confirm: "" }); setOpen(false);
  }

  return (
    <div className="mt-2">
      {!open && <button type="button" className="text-xs text-danger underline-offset-2 hover:underline" onClick={() => setOpen(true)}>Reset {target.name}&apos;s password</button>}
      {open && (
        <form onSubmit={go} className="mt-2 grid gap-2 rounded-card border border-danger/30 bg-danger/5 p-3 sm:grid-cols-3">
          <p className="text-xs text-muted sm:col-span-3">For when {target.name} is locked out. Their current password stops working.</p>
          <label className="flex flex-col gap-1 text-xs"><span className="text-muted">Your password</span><input className={field} type="password" value={v.password} onChange={set("password")} autoComplete="current-password" required /></label>
          <label className="flex flex-col gap-1 text-xs"><span className="text-muted">New password for {target.name}</span><input className={field} type="password" value={v.newPassword} onChange={set("newPassword")} autoComplete="new-password" minLength={8} required /></label>
          <label className="flex flex-col gap-1 text-xs"><span className="text-muted">Type <b>{target.name}</b> to confirm</span><input className={field} value={v.confirm} onChange={set("confirm")} autoComplete="off" required /></label>
          <div className="flex justify-end gap-2 sm:col-span-3">
            <button type="button" className="rounded-card border border-line px-3 py-1.5 text-xs" onClick={() => { setOpen(false); setMessage(null); }}>Cancel</button>
            <button type="submit" className="rounded-card bg-danger px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50" disabled={busy || v.confirm !== target.name}>{busy ? "Resetting…" : "Reset password"}</button>
          </div>
        </form>
      )}
      {message && <p role="status" className={`mt-2 text-xs ${message.ok ? "text-success" : "text-danger"}`}>{message.text}</p>}
    </div>
  );
}
