"use client";

import { useEffect, useState } from "react";
import { Locked, shortDate, vaultApi } from "./api";
import s from "./vault.module.css";

type Info = { due: boolean; last: { at: string; by: string } | null; mailConfigured: boolean; email: string | null; backendId: string | null; backends: { id: string; name: string; kind: string }[] };

// Monthly export: every account with its password, old passwords and a report, in one Excel file locked with the
// view password. Downloaded, and optionally emailed and/or saved to a storage backend.
export function ExportDialog({ onClose, onLocked, toast }: { onClose: () => void; onLocked: () => void; toast: (t: string) => void }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [sendEmail, setSendEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [backendId, setBackendId] = useState("");
  const [viewPassword, setViewPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    vaultApi<Info>("/export").then((d) => { setInfo(d); setEmail(d.email ?? ""); setSendEmail(!!d.email && d.mailConfigured); setBackendId(d.backendId ?? ""); }).catch((e) => setError(e.message));
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/vault/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ viewPassword, email: sendEmail ? email : null, backendId: backendId || null }) });
      if (res.status === 423) throw new Locked();
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Export failed");
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "vault-export.xlsx";
      const url = URL.createObjectURL(await res.blob());
      Object.assign(document.createElement("a"), { href: url, download: name }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      const delivery = JSON.parse(decodeURIComponent(res.headers.get("x-export-delivery") ?? "%7B%7D")) as { sent?: string[]; failed?: string[] };
      toast(delivery.failed?.length ? `Downloaded. Not delivered: ${delivery.failed.join("; ")}` : `Downloaded${delivery.sent?.length ? ` and sent to ${delivery.sent.join(", ")}` : ""}. Open it with your view password.`);
      onClose();
    } catch (err) {
      if (err instanceof Locked) { onLocked(); return; }
      setError(err instanceof Error ? err.message : "Export failed");
      setViewPassword("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form onSubmit={go} role="dialog" aria-modal="true" aria-labelledby="pv-export-title" className={`${s.dialog} liquid-glass`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="pv-export-title" className="m-0 text-[22px] font-semibold">Monthly export</h2>
            <div className={`mt-0.5 text-[13px] ${s.muted}`}>{info?.last ? `Last one ${shortDate(info.last.at)} by ${info.last.by}` : "No export yet"}{info?.due ? " · due this month" : ""}</div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className={`h-9 w-9 text-2xl ${s.muted}`}>×</button>
        </div>
        <div className={s.note}>One Excel file with every account and its password, the old passwords and a short report. It is locked with your view password: Excel, Numbers and LibreOffice ask for it to open the file. The password is never sent with it.</div>

        <label className={s.check} style={{ minHeight: 36 }}><input type="checkbox" checked readOnly disabled className="h-[18px] w-[18px]" />Download to this device</label>
        {info?.mailConfigured ? (
          <>
            <label className={s.check} style={{ minHeight: 36 }}><input type="checkbox" className="h-[18px] w-[18px]" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />Email it</label>
            {sendEmail && <label className={s.field}>Send to<input className={s.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" /></label>}
          </>
        ) : <div className={`text-[13px] ${s.muted}`}>Email: not set up (add SMTP_HOST, SMTP_USER, SMTP_PASS to .env, see DATA_STORAGE.md).</div>}
        <label className={s.field}>Also save to
          <select className={s.input} value={backendId} onChange={(e) => setBackendId(e.target.value)}>
            <option value="">Nowhere else</option>
            {info?.backends.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <label className={s.field}>View password
          <input className={`${s.input} ${error ? s.inputError : ""}`} type="password" value={viewPassword} onChange={(e) => setViewPassword(e.target.value)} autoComplete="off" required autoFocus />
        </label>
        {error && <div className={s.error} role="alert">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" className={s.btnOutline} onClick={onClose}>Cancel</button>
          <button type="submit" className={s.btn} disabled={busy || !viewPassword}>{busy ? "Creating…" : "Create export"}</button>
        </div>
      </form>
    </div>
  );
}
