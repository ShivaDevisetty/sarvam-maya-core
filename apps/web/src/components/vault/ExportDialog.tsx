"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { Segmented } from "@/components/ui/Segmented";
import { encryptVaultBackup, downloadVaultBackupFile, calculateEntropy } from "@/lib/vaultUtils";
import { Locked, openSealedItems, shortDate, vaultApi } from "./api";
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
  const [exportType, setExportType] = useState<"backup" | "excel">("backup");
  const [info, setInfo] = useState<Info | null>(null);

  // JSON Encrypted Backup state
  const [backupPassphrase, setBackupPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");

  // Excel Archive state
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

  async function handleBackupExport(e: React.FormEvent) {
    e.preventDefault();
    if (!backupPassphrase || backupPassphrase.length < 6) {
      setError("Master backup passphrase must be at least 6 characters.");
      return;
    }
    if (backupPassphrase !== confirmPassphrase) {
      setError("Passphrases do not match.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const res = await fetch("/api/vault/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ viewPassword, backup: true }),
      });
      if (res.status === 423) throw new Locked();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Encrypted backup export failed.");
      // Entries sealed in this browser come sealed; they're opened here before the backup seals them again.
      const items: unknown[] = await openSealedItems(data.items ?? []);
      const backup = await encryptVaultBackup(items, backupPassphrase);
      downloadVaultBackupFile(backup);
      toast(`Exported ${backup.itemCount} vault items into encrypted backup (.enc.json).`);
      onClose();
    } catch (err) {
      if (err instanceof Locked) {
        onLocked();
        return;
      }
      setError(err instanceof Error ? err.message : "Encrypted backup export failed.");
      setViewPassword("");
    } finally {
      setBusy(false);
    }
  }

  async function handleExcelExport(e: React.FormEvent) {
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
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "vault-export.json";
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
          : `Downloaded${delivery.sent?.length ? ` and sent to ${delivery.sent.join(", ")}` : ""}.`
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

  const passphraseEntropy = calculateEntropy(backupPassphrase);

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
        aria-labelledby="pv-export-title"
        className={`${s.dialog} max-w-[520px]`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="pv-export-title" className="text-xl font-bold tracking-tight text-fg">
              Vault Export &amp; Backup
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

        {/* Tab switch */}
        <div className="pt-1">
          <Segmented<"backup" | "excel">
            label="Export Format"
            value={exportType}
            onChange={(t) => {
              setExportType(t);
              setError("");
            }}
            options={[
              { value: "backup", label: "Encrypted Backup (.enc.json)" },
              { value: "excel", label: "Server-encrypted archive (.json)" },
            ]}
          />
        </div>

        {exportType === "backup" ? (
          <form onSubmit={handleBackupExport} className="flex flex-col gap-4">
            <div className={s.note}>
              AES-256-GCM encrypted backup of all vault credentials. Key derived via PBKDF2 (100,000 iterations, SHA-256, 16-byte random salt). You can restore this backup on any device using your passphrase.
            </div>

            <label className={s.field}>
              View Password
              <input
                className={`${s.input} ${error ? s.inputError : ""}`}
                type="password"
                value={viewPassword}
                onChange={(e) => setViewPassword(e.target.value)}
                autoComplete="current-password"
                required
                autoFocus
                placeholder="Needed to read the passwords for the backup…"
              />
            </label>

            <label className={s.field}>
              <div className="flex items-center justify-between">
                <span>Master Backup Passphrase</span>
                {backupPassphrase && (
                  <span className="text-xs font-semibold text-accent">
                    {passphraseEntropy.strength} ({passphraseEntropy.entropy} bits)
                  </span>
                )}
              </div>
              <input
                className={`${s.input} ${error ? s.inputError : ""}`}
                type="password"
                value={backupPassphrase}
                onChange={(e) => setBackupPassphrase(e.target.value)}
                autoComplete="new-password"
                required
                placeholder="Enter strong backup passphrase (min 6 chars)…"
              />
            </label>

            <label className={s.field}>
              Confirm Backup Passphrase
              <input
                className={`${s.input} ${error ? s.inputError : ""}`}
                type="password"
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                autoComplete="new-password"
                required
                placeholder="Re-enter backup passphrase…"
              />
            </label>

            {error && (
              <div className="text-xs font-semibold text-danger" role="alert">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" className={s.btnOutline} onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className={s.btn}
                disabled={busy || !viewPassword || !backupPassphrase || !confirmPassphrase}
              >
                <AppIcon name="download" size={16} />
                <span>{busy ? "Encrypting & Exporting…" : "Export Encrypted Backup"}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleExcelExport} className="flex flex-col gap-4">
            <div className={s.note}>
              Downloads a JSON archive of your Vault with the passwords still encrypted by this app&apos;s server key (FIELD_ENCRYPTION_KEY). It can only be read with that key; to keep a backup you can restore yourself, use Encrypted Backup.
            </div>

            <label className={s.check}>
              <input type="checkbox" checked readOnly disabled className="h-4 w-4 accent-accent" />
              <span className="text-sm font-medium text-fg">Download the archive to this device</span>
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

            {error && (
              <div className="text-xs font-semibold text-danger" role="alert">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" className={s.btnOutline} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className={s.btn} disabled={busy || !viewPassword}>
                {busy ? "Generating…" : "Create Export"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
