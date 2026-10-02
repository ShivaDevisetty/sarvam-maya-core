"use client";

import { useEffect, useRef, useState } from "react";
import { OTHER_REASON, REASONS } from "@/lib/vault/model";
import { isHighRisk, PasswordField } from "./PasswordMeter";
import { Locked, type Row } from "./api";
import s from "./vault.module.css";

export type Action =
  | { kind: "show" | "copy"; account: Row; version?: string; versionLabel?: string }
  | { kind: "change" | "checkout"; account: Row }
  | { kind: "file"; account: Row; attachment: { id: string; fileName: string } };

const TITLES = { show: "Show password", copy: "Copy password", change: "Change password", checkout: "Check out", file: "Open backup codes" };
const SECONDS = 30;

let clipboardTimer: number | undefined;
// Copy, then clear the clipboard after 30 s (best effort: browsers only allow it while the page has focus).
export async function copySecret(text: string) {
  await navigator.clipboard.writeText(text);
  window.clearTimeout(clipboardTimer);
  clipboardTimer = window.setTimeout(() => { navigator.clipboard.writeText("").catch(() => undefined); }, SECONDS * 1000);
}

// The reason dialog in front of every secret: reason (+ note for "Other") and the view password, then the result.
export function ActionDialog({ action, onClose, onDone, onLocked, toast }: { action: Action; onClose: () => void; onDone: () => void; onLocked: () => void; toast: (t: string) => void }) {
  const { account } = action;
  const [reason, setReason] = useState<string>(action.kind === "change" ? "To change the password" : "");
  const [note, setNote] = useState("");
  const [viewPassword, setViewPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [file, setFile] = useState<{ url: string; type: string; text?: string } | null>(null);
  const [changed, setChanged] = useState(false);
  const [left, setLeft] = useState(SECONDS);
  const first = useRef<HTMLSelectElement>(null);

  useEffect(() => { first.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // A shown password closes itself after 30 s.
  useEffect(() => {
    if (secret === null) return;
    const id = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(id);
  }, [secret]);
  useEffect(() => { if (left === 0) onClose(); }, [left, onClose]);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  const needsView = action.kind !== "checkout";
  const other = reason === OTHER_REASON;
  const ready = reason && (!other || note.trim()) && (!needsView || viewPassword) && (action.kind !== "change" || (newPassword && !isHighRisk(newPassword)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setError("");
    const body = { reason, note: note.trim() || undefined, viewPassword };
    const base = `/api/vault/accounts/${encodeURIComponent(account.id)}`;
    try {
      if (action.kind === "file") {
        const res = await fetch(`${base}/attachment/open`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, attachmentId: action.attachment.id }) });
        if (res.status === 423) throw new Locked();
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Couldn't open the file");
        const blob = await res.blob();
        const type = res.headers.get("content-type") ?? "";
        setFile({ url: URL.createObjectURL(blob), type, text: type.startsWith("text/") ? await blob.text() : undefined });
        return;
      }
      const path = action.kind === "change" ? "change" : action.kind === "checkout" ? "checkout" : "reveal";
      const payload = action.kind === "change" ? { ...body, password: newPassword } : action.kind === "checkout" ? { reason, note: body.note } : { ...body, mode: action.kind, version: ("version" in action && action.version) || "current" };
      const res = await fetch(`${base}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 423) throw new Locked();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      if (action.kind === "change") { setChanged(true); onDone(); return; }
      if (action.kind === "checkout") { toast("Checked out. Check it in when you're done."); onDone(); onClose(); return; }
      if (action.kind === "copy") {
        try { await copySecret(data.password); toast("Copied. The clipboard clears in 30 seconds."); onDone(); onClose(); return; }
        catch { /* no clipboard permission: show it instead, with a Copy button */ }
      }
      setSecret(data.password);
      onDone();
    } catch (err) {
      if (err instanceof Locked) { onLocked(); return; }
      setError(err instanceof Error ? err.message : "Something went wrong");
      setViewPassword("");
    } finally {
      setBusy(false);
    }
  }

  const done = secret !== null || file !== null || changed;
  return (
    <div className={s.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="pv-dlg-title" className={`${s.dialog} ${file && !file.type.startsWith("text/") ? s.wide : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="pv-dlg-title" className="m-0 text-[22px] font-semibold">{action.kind === "show" && action.versionLabel ? `Show ${action.versionLabel.toLowerCase()}` : TITLES[action.kind]}</h2>
            <div className={`mt-0.5 text-[13px] ${s.muted}`}>{account.username} on {account.host ?? account.name}</div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className={`h-9 w-9 text-2xl ${s.muted}`}>×</button>
        </div>

        {!done && (
          <form onSubmit={submit} className="flex flex-col gap-3.5">
            {action.kind === "change" && <PasswordField label="New password" value={newPassword} onChange={setNewPassword} itemId={account.id} />}
            {action.kind === "change" && newPassword && isHighRisk(newPassword) && <div className={s.error}>High-risk passwords can't be saved. Use a suggestion or make it stronger.</div>}
            <label className={s.field}>Reason
              <select ref={first} className={s.input} value={reason} onChange={(e) => setReason(e.target.value)} required>
                <option value="" />
                {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <label className={s.field}>{other ? "Note (required)" : "Note (optional)"}
              <input className={s.input} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} required={other} />
            </label>
            {needsView && (
              <label className={s.field}>View password
                <input className={`${s.input} ${error ? s.inputError : ""}`} type="password" value={viewPassword} onChange={(e) => setViewPassword(e.target.value)} autoComplete="off" />
              </label>
            )}
            {error && <div className={s.error} role="alert">{error}</div>}
            <div className="flex justify-end">
              <button type="submit" className={s.btn} disabled={!ready || busy} style={{ height: 38, padding: "0 24px" }}>
                {busy ? "Checking…" : action.kind === "change" ? "Change password" : action.kind === "checkout" ? "Check out" : action.kind === "file" ? "Open" : action.kind === "copy" ? "Copy" : "Show"}
              </button>
            </div>
          </form>
        )}

        {secret !== null && (
          <>
            {action.kind !== "file" && "versionLabel" in action && action.versionLabel && <div className={`text-[13px] ${s.muted}`}>{action.versionLabel}</div>}
            <div className={`${s.secret} ${s.mono}`}>{secret}</div>
            <div className="flex items-center justify-between gap-3">
              <span className={`text-[13px] ${s.muted}`}>Closes automatically in {left} seconds</span>
              <button type="button" className={s.btn} onClick={() => copySecret(secret).then(() => toast("Copied. The clipboard clears in 30 seconds."), () => toast("Couldn't copy here"))}>Copy</button>
            </div>
          </>
        )}

        {file && (
          <>
            <div className={`text-[13px] ${s.muted}`}>{action.kind === "file" ? action.attachment.fileName : ""} · not saved to this device</div>
            {file.text !== undefined ? <pre className={`${s.secret} ${s.mono} max-h-[50vh] overflow-auto whitespace-pre-wrap text-sm`}>{file.text}</pre>
              : file.type.startsWith("image/") ? <img src={file.url} alt="Backup codes" className="max-h-[65vh] w-full object-contain" />
              : <iframe src={file.url} title="Backup codes" className="h-[65vh] w-full border-0" />}
          </>
        )}

        {changed && (
          <>
            <div className={`${s.pill} ${s.ok} self-start`}><span className={s.dot} />Password changed in Vaultwarden</div>
            <div className={s.body}>The old password is kept under Versions. Now change it on the site too, so they match.</div>
            <div className="flex justify-end gap-2">
              {account.uri && <a className={s.btnOutline} href={account.uri} target="_blank" rel="noopener noreferrer">Open {account.host}</a>}
              <button type="button" className={s.btn} onClick={onClose}>Done</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
