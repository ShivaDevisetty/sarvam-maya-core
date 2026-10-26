"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { Locked, shortDate, vaultApi } from "./api";
import s from "./vault.module.css";

type Info = {
  due: boolean;
  last: { at: string; by: string } | null;
  mailConfigured: boolean;
  email: string | null;
  backendId: string | null;
  backends: { id: string; name: string; kind: string }[];
};

export function ExportDialog({
  onClose,
  onLocked,
  toast,
}: {
  onClose: () => void;
  onLocked: () => void;
  toast: (t: string) => void;
}) {
  const [info, setInfo] = useState<Info | null>(null);
  const [sendEmail, setSendEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [backendId, setBackendId] = useState("");
  const [viewPassword, setViewPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    vaultApi<Info>("/export")
      .then((d) => {
        setInfo(d);
        setEmail(d.email ?? "");
        setSendEmail(!!d.email && d.mailConfigured);
        setBackendId(d.backendId ?? "");
      })
      .catch((e) => setError(e.message));

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/vault/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ viewPassword, email: sendEmail ? email : null, backendId: backendId || null }),
      });
      if (res.status === 423) throw new Locked();
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Export failed");
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "vault-export.xlsx";
      const url = URL.createObjectURL(await res.blob());
      Object.assign(document.createElement("a"), { href: url, download: name }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      const delivery = JSON.parse(decodeURIComponent(res.headers.get("x-export-delivery") ?? "%7B%7D")) as {
        sent?: string[];
        failed?: string[];
      };
      toast(
        delivery.failed?.length
          ? `Downloaded. Not delivered: ${delivery.failed.join("; ")}`
          : `Downloaded${delivery.sent?.length ? ` and sent to ${delivery.sent.join(", ")}` : ""}. Open it with your view password.`
      );
      onClose();
    } catch (err) {
      if (err instanceof Locked) {
        onLocked();
        return;
      }
      setError(err instanceof Error ? err.message : "Export failed");
      setViewPassword("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={s.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={go}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pv-export-title"
        className={s.dialog}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="pv-export-title" className="text-xl font-bold tracking-tight text-fg">
              Monthly Encrypted Export
            </h2>
            <div className="mt-1 text-xs text-muted">
              {info?.last ? `Last export: ${shortDate(info.last.at)} by ${info.last.by}` : "No exports created yet"}
              {info?.due ? " · due this month" : ""}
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

        <div className={s.note}>
          Generates an Excel spreadsheet of all stored credentials and audit history. Encrypted with your view password: Excel, Numbers, and LibreOffice require the password to open.
        </div>

        <label className={s.check}>
          <input type="checkbox" checked readOnly disabled className="h-4 w-4 accent-accent" />
          <span className="text-sm font-medium text-fg">Download encrypted Excel to this device</span>
        </label>

        {info?.mailConfigured ? (
          <>
            <label className={s.check}>
              <input
                type="checkbox"
                className="h-4 w-4 accent-accent"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
              />
              <span className="text-sm font-medium text-fg">Email encrypted file</span>
            </label>
            {sendEmail && (
              <label className={s.field}>
                Destination Email
                <input
                  className={s.input}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                />
              </label>
            )}
          </>
        ) : (
          <div className="text-xs text-muted">
            Email delivery not configured. (Configure SMTP settings to enable delivery).
          </div>
        )}

        <label className={s.field}>
          Storage Destination
          <select className={s.input} value={backendId} onChange={(e) => setBackendId(e.target.value)}>
            <option value="">Local download only</option>
            {info?.backends.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>

        <label className={s.field}>
          View Password
          <input
            className={`${s.input} ${error ? s.inputError : ""}`}
            type="password"
            value={viewPassword}
            onChange={(e) => setViewPassword(e.target.value)}
            autoComplete="off"
            required
            autoFocus
            placeholder="Enter view password to encrypt archive…"
          />
        </label>

        {error && <div className="text-xs font-semibold text-danger" role="alert">{error}</div>}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className={s.btnOutline} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={s.btn} disabled={busy || !viewPassword}>
            {busy ? "Generating…" : "Create Export"}
          </button>
        </div>
      </form>
    </div>
  );
}
