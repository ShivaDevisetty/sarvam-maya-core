"use client";

import { useEffect, useRef, useState } from "react";
import { OTHER_REASON, REASONS } from "@/lib/vault/model";
import { AppIcon } from "@/components/icons/AppIcon";
import { checkPasswordBreach, type BreachAuditResult } from "@/lib/vaultUtils";
import { isHighRisk, PasswordField } from "./PasswordMeter";
import { Locked, type Row } from "./api";
import s from "./vault.module.css";

export type Action =
  | { kind: "show" | "copy"; account: Row; version?: string; versionLabel?: string }
  | { kind: "change"; account: Row }
  | { kind: "file"; account: Row; attachment: { id: string; fileName: string } };

const TITLES = { show: "Show password", copy: "Copy password", change: "Change password", file: "Open backup codes" };
const SECONDS = 30;

let clipboardTimer: number | undefined;
export async function copySecret(text: string) {
  await navigator.clipboard.writeText(text);
  window.clearTimeout(clipboardTimer);
  clipboardTimer = window.setTimeout(() => {
    navigator.clipboard.writeText("").catch(() => undefined);
  }, SECONDS * 1000);
}

export function ActionDialog({
  action,
  onClose,
  onDone,
  onLocked,
  toast,
}: {
  action: Action;
  onClose: () => void;
  onDone: () => void;
  onLocked: () => void;
  toast: (t: string) => void;
}) {
  const { account } = action;
  const [reason, setReason] = useState<string>(action.kind === "change" ? "To change the password" : "");
  const [note, setNote] = useState("");
  const [viewPassword, setViewPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [breachResult, setBreachResult] = useState<BreachAuditResult | null>(null);
  const [file, setFile] = useState<{ url: string; type: string; text?: string } | null>(null);
  const [changed, setChanged] = useState(false);
  const [left, setLeft] = useState(SECONDS);
  const first = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!secret) return;
    checkPasswordBreach(secret)
      .then(setBreachResult)
      .catch(() => setBreachResult(null));
  }, [secret]);

  useEffect(() => {
    first.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (secret === null) return;
    const id = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(id);
  }, [secret]);

  useEffect(() => {
    if (left === 0) onClose();
  }, [left, onClose]);

  useEffect(() => () => {
    if (file) URL.revokeObjectURL(file.url);
  }, [file]);

  const other = reason === OTHER_REASON;
  const ready =
    reason && (!other || note.trim()) && viewPassword && (action.kind !== "change" || (newPassword && !isHighRisk(newPassword)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    const body = { reason, note: note.trim() || undefined, viewPassword };
    const base = `/api/vault/accounts/${encodeURIComponent(account.id)}`;
    try {
      if (action.kind === "file") {
        const res = await fetch(`${base}/attachment/open`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, attachmentId: action.attachment.id }),
        });
        if (res.status === 423) throw new Locked();
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Couldn't open the file");
        const blob = await res.blob();
        const type = res.headers.get("content-type") ?? "";
        setFile({ url: URL.createObjectURL(blob), type, text: type.startsWith("text/") ? await blob.text() : undefined });
        return;
      }
      const path = action.kind === "change" ? "change" : "reveal";
      const payload =
        action.kind === "change"
          ? { ...body, password: newPassword }
          : { ...body, mode: action.kind, version: ("version" in action && action.version) || "current" };
      const res = await fetch(`${base}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 423) throw new Locked();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      if (action.kind === "change") {
        setChanged(true);
        onDone();
        return;
      }
      if (action.kind === "copy") {
        try {
          await copySecret(data.password);
          toast("Copied. Clipboard clears in 30 seconds.");
          onDone();
          onClose();
          return;
        } catch {
          // fallback to display
        }
      }
      setSecret(data.password);
      onDone();
    } catch (err) {
      if (err instanceof Locked) {
        onLocked();
        return;
      }
      setError(err instanceof Error ? err.message : "Authentication error");
      setViewPassword("");
    } finally {
      setBusy(false);
    }
  }

  const done = secret !== null || file !== null || changed;
  return (
    <div
      className={s.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pv-dlg-title"
        className={`${s.dialog} ${file && !file.type.startsWith("text/") ? s.wide : ""}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="pv-dlg-title" className="text-xl font-bold tracking-tight text-fg">
              {action.kind === "show" && action.versionLabel
                ? `Show ${action.versionLabel.toLowerCase()}`
                : TITLES[action.kind]}
            </h2>
            <div className="mt-1 text-xs text-muted">
              {account.username} on {account.host ?? account.name}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-fg"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>

        {!done && (
          <form onSubmit={submit} className="flex flex-col gap-4">
            {action.kind === "change" && (
              <PasswordField
                label="New password"
                value={newPassword}
                onChange={setNewPassword}
                itemId={account.id}
              />
            )}
            {action.kind === "change" && newPassword && isHighRisk(newPassword) && (
              <div className="text-xs font-medium text-danger">
                High-risk passwords can&apos;t be saved. Use a suggestion or make it stronger.
              </div>
            )}
            <label className={s.field}>
              Access Reason
              <select
                ref={first}
                className={s.input}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              >
                <option value="" />
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className={s.field}>
              {other ? "Reason Note (required)" : "Reason Note (optional)"}
              <input
                className={s.input}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                required={other}
                placeholder="Brief justification for audit log…"
              />
            </label>
            <label className={s.field}>
              View Password
              <input
                className={`${s.input} ${error ? s.inputError : ""}`}
                type="password"
                value={viewPassword}
                onChange={(e) => setViewPassword(e.target.value)}
                autoComplete="off"
                placeholder="Enter view password…"
              />
            </label>
            {error && <div className="text-xs font-semibold text-danger" role="alert">{error}</div>}
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className={s.btn}
                disabled={!ready || busy}
              >
                {busy
                  ? "Verifying…"
                  : action.kind === "change"
                  ? "Change password"
                  : action.kind === "file"
                  ? "Open file"
                  : action.kind === "copy"
                  ? "Copy password"
                  : "Reveal password"}
              </button>
            </div>
          </form>
        )}

        {secret !== null && (
          <div className="flex flex-col gap-4">
            {action.kind !== "file" && "versionLabel" in action && action.versionLabel && (
              <div className="text-xs text-muted">{action.versionLabel}</div>
            )}
            <div className={`${s.secret} ${s.mono}`}>{secret}</div>
            {breachResult && (
              <div>
                {breachResult.breached ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-expense/10 px-3 py-1 text-xs font-semibold text-expense">
                    <AppIcon name="alert" size={13} />
                    <span>Breach detected: Found in {breachResult.count.toLocaleString()} known data leaks (HIBP)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-income/10 px-3 py-1 text-xs font-semibold text-income">
                    <AppIcon name="check" size={13} />
                    <span>Safe credential: Zero known public breaches (k-anonymity verified)</span>
                  </span>
                )}
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted">Closes automatically in {left} seconds</span>
              <button
                type="button"
                className={s.btn}
                onClick={() =>
                  copySecret(secret).then(
                    () => toast("Copied. Clipboard clears in 30 seconds."),
                    () => toast("Couldn't copy to clipboard")
                  )
                }
              >
                <AppIcon name="copy" size={14} />
                <span>Copy</span>
              </button>
            </div>
          </div>
        )}

        {file && (
          <div className="flex flex-col gap-4">
            <div className="text-xs text-muted">
              {action.kind === "file" ? action.attachment.fileName : ""} · decrypted in browser
            </div>
            {file.text !== undefined ? (
              <pre className={`${s.secret} ${s.mono} max-h-[50vh] overflow-auto whitespace-pre-wrap text-xs`}>
                {file.text}
              </pre>
            ) : file.type.startsWith("image/") ? (
              <img src={file.url} alt="Backup codes" decoding="async" className="max-h-[65vh] w-full rounded-card object-contain" />
            ) : (
              <iframe src={file.url} title="Backup codes" className="h-[65vh] w-full rounded-card border-0" />
            )}
          </div>
        )}

        {changed && (
          <div className="flex flex-col gap-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-container px-3 py-1 text-xs font-semibold text-on-container self-start">
              <span className="h-2 w-2 rounded-full bg-accent" />
              <span>Password updated in Vault</span>
            </div>
            <p className="text-sm text-fg">
              The previous password was saved under Versions. Remember to update the password on the remote service so credentials match.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              {account.uri && (
                <a className={s.btnOutline} href={account.uri} target="_blank" rel="noopener noreferrer">
                  Open {account.host}
                </a>
              )}
              <button type="button" className={s.btn} onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
