"use client";

import { useState, useEffect, useRef } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import {
  readAndDecryptVaultBackup,
  resolveVaultImportConflicts,
  type DecryptedVaultItem,
  type RestoreStrategy,
} from "@/lib/vaultUtils";
import { vaultApi, Locked } from "./api";
import s from "./vault.module.css";

export interface ImportBackupDialogProps {
  onClose: () => void;
  onRestored: () => void;
  onLocked: () => void;
  toast: (msg: string) => void;
  existingItems?: { title?: string; name?: string; username?: string | null }[];
}

export function ImportBackupDialog({
  onClose,
  onRestored,
  onLocked,
  toast,
  existingItems = [],
}: ImportBackupDialogProps) {
  const [step, setStep] = useState<"upload" | "preview">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [decryptedItems, setDecryptedItems] = useState<DecryptedVaultItem[]>([]);
  const [strategy, setStrategy] = useState<RestoreStrategy>("merge");
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setFile(dropped);
      setError("");
    }
  };

  const handleDecrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select an encrypted vault backup file (.enc.json).");
      return;
    }
    if (!passphrase || passphrase.length < 4) {
      setError("Please enter the master backup passphrase (at least 4 characters).");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const res = await readAndDecryptVaultBackup(file, passphrase);
      if (!res.success || !res.items) {
        setError(res.error || "Failed to decrypt backup. Check your passphrase.");
        return;
      }

      if (res.items.length === 0) {
        setError("The decrypted backup contains no valid vault records.");
        return;
      }

      setDecryptedItems(res.items);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error reading backup file.");
    } finally {
      setBusy(false);
    }
  };

  const resolution = resolveVaultImportConflicts(decryptedItems, existingItems, strategy);

  const handleRestore = async () => {
    if (resolution.itemsToImport.length === 0) {
      setError("No new items to import with the selected merge strategy.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const payloadItems = resolution.itemsToImport.map((item) => ({
        title: item.title,
        username: item.username,
        password: item.password,
        notes: item.notes,
        uri: item.uri,
        category: item.category,
        favorite: item.favorite,
        extraFields: item.extraFields,
      }));

      const res = await vaultApi<{ success: boolean; error?: string; importedCount?: number; updatedCount?: number }>("/import", {
        body: { items: payloadItems, strategy },
      });

      if (!res.success) {
        throw new Error(res.error || "Failed to restore items");
      }

      const imported = res.importedCount || 0;
      const updated = res.updatedCount || 0;
      toast(`Successfully restored ${imported + updated} vault items (${imported} new, ${updated} updated).`);
      onRestored();
      onClose();
    } catch (err) {
      if (err instanceof Locked) {
        onLocked();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to import items into database.");
    } finally {
      setBusy(false);
    }
  };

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
        aria-labelledby="import-dialog-title"
        className={`${s.dialog} max-w-[540px]`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="import-dialog-title" className="text-xl font-bold tracking-tight text-fg">
              {step === "upload" ? "Import Vault Backup" : "Review & Restore Items"}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {step === "upload"
                ? "Decrypt your .enc.json backup client-side using your master passphrase"
                : `Found ${decryptedItems.length} accounts in backup. Select merge strategy.`}
            </p>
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

        {step === "upload" ? (
          <form onSubmit={handleDecrypt} className="flex flex-col gap-4">
            {/* Dropzone */}
            <div
              className={`${s.drop} ${dragOver ? "border-accent bg-container/10" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.enc.json"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) {
                    setFile(picked);
                    setError("");
                  }
                }}
              />
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-container text-on-container">
                <AppIcon name={file ? "document" : "upload"} size={20} />
              </div>
              <div className="flex flex-col overflow-hidden text-start">
                <span className="text-sm font-semibold text-fg truncate">
                  {file ? file.name : "Choose or drag .enc.json backup"}
                </span>
                <span className="text-xs text-muted">
                  {file ? `${(file.size / 1024).toFixed(1)} KB` : "Click to select a Sarvix encrypted vault backup file"}
                </span>
              </div>
            </div>

            {/* Passphrase Input */}
            <label className={s.field}>
              Master Backup Passphrase
              <input
                className={`${s.input} ${error ? s.inputError : ""}`}
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                autoComplete="current-password"
                required
                placeholder="Enter passphrase used to encrypt this backup…"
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
              <button type="submit" className={s.btn} disabled={busy || !file || !passphrase}>
                <AppIcon name="lock" size={16} />
                <span>{busy ? "Decrypting…" : "Inspect & Decrypt"}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Decryption Summary Chips */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-surface-muted p-3 text-center">
              <div className="flex flex-col">
                <span className="text-xs text-muted">Total in Backup</span>
                <span className="text-lg font-bold text-fg">{resolution.totalCount}</span>
              </div>
              <div className="flex flex-col border-x border-line">
                <span className="text-xs text-muted">New Accounts</span>
                <span className="text-lg font-bold text-income">+{resolution.newCount}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-muted">Existing</span>
                <span className="text-lg font-bold text-accent">{resolution.duplicatesCount}</span>
              </div>
            </div>

            {/* Conflict Strategy Selection */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-muted">Restore Strategy</span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setStrategy("merge")}
                  className={`flex flex-col items-start gap-1 rounded-2xl p-3 text-start transition-colors border ${
                    strategy === "merge"
                      ? "border-accent bg-container text-on-container"
                      : "border-line bg-surface-muted text-muted hover:text-fg"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-sm">
                    <AppIcon name={strategy === "merge" ? "check" : "add"} size={16} />
                    <span>Merge &amp; Skip</span>
                  </div>
                  <span className="text-xs opacity-80">
                    Import {resolution.newCount} new accounts. Skip {resolution.duplicatesCount} existing items.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStrategy("overwrite")}
                  className={`flex flex-col items-start gap-1 rounded-2xl p-3 text-start transition-colors border ${
                    strategy === "overwrite"
                      ? "border-accent bg-container text-on-container"
                      : "border-line bg-surface-muted text-muted hover:text-fg"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-sm">
                    <AppIcon name={strategy === "overwrite" ? "check" : "refresh"} size={16} />
                    <span>Overwrite</span>
                  </div>
                  <span className="text-xs opacity-80">
                    Update passwords for {resolution.duplicatesCount} items and import {resolution.newCount} new.
                  </span>
                </button>
              </div>
            </div>

            {/* Preview of accounts */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-muted">
                Accounts to be restored ({resolution.itemsToImport.length})
              </span>
              <div className="max-h-36 overflow-y-auto rounded-xl border border-line bg-surface divide-y divide-line">
                {resolution.itemsToImport.slice(0, 6).map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 text-xs">
                    <div className="flex flex-col truncate pe-2">
                      <span className="font-semibold text-fg truncate">{item.title}</span>
                      <span className="text-muted truncate">{item.username || "No username"}</span>
                    </div>
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted shrink-0">
                      {item.category || "Logins"}
                    </span>
                  </div>
                ))}
                {resolution.itemsToImport.length > 6 && (
                  <div className="p-2 text-center text-xs text-muted">
                    +{resolution.itemsToImport.length - 6} more accounts
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="text-xs font-semibold text-danger" role="alert">
                {error}
              </div>
            )}

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                className={s.btnOutline}
                onClick={() => {
                  setStep("upload");
                  setError("");
                }}
              >
                Back
              </button>
              <div className="flex gap-2">
                <button type="button" className={s.btnOutline} onClick={onClose}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={s.btn}
                  onClick={handleRestore}
                  disabled={busy || resolution.itemsToImport.length === 0}
                >
                  <AppIcon name="check" size={16} />
                  <span>
                    {busy
                      ? "Restoring…"
                      : `Restore (${resolution.itemsToImport.length})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

