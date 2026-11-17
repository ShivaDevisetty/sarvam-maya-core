"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { PASSPHRASE_WORDS } from "@/lib/vaultUtils";
import s from "./vault.module.css";

interface RecoveryKitDialogProps {
  onClose: () => void;
  toast: (t: string) => void;
}

export function RecoveryKitDialog({ onClose, toast }: RecoveryKitDialogProps) {
  const [mnemonic, setMnemonic] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Generate 12 high-entropy words
    const randomBuffer = new Uint32Array(12);
    window.crypto.getRandomValues(randomBuffer);
    const words = Array.from(randomBuffer).map(
      (n) => PASSPHRASE_WORDS[n % PASSPHRASE_WORDS.length]
    );
    setMnemonic(words);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const fullPhrase = mnemonic.join(" ");

  const buildDocument = () => {
    const timestamp = new Date().toISOString();
    return `================================================================================
SARVIX CORE — VAULT BACKUP PASSPHRASE KIT
================================================================================

Generated At:      ${timestamp}

--------------------------------------------------------------------------------
BACKUP PASSPHRASE (12 WORDS):
--------------------------------------------------------------------------------
${mnemonic
  .map((w, i) => `${String(i + 1).padStart(2, " ")}. ${w.padEnd(14, " ")}`)
  .reduce((acc, curr, idx) => acc + curr + ((idx + 1) % 3 === 0 ? "\n" : ""), "")}

Full Passphrase:
${fullPhrase}

--------------------------------------------------------------------------------
HOW TO USE IT:
--------------------------------------------------------------------------------
1. These words are not linked to your Vault until you use them. In the Vault, open
   More > "Export encrypted backup" and enter this phrase as the Master Backup Passphrase.
2. Only backups made with this phrase open with it. It does not unlock the Vault
   and does not replace your master password.
3. Store this document offline (printed or on an offline drive). Never upload or
   email it. Anyone with this phrase and a backup can read your passwords.
4. To restore: in the Vault, open More > "Import backup", select your .enc.json backup,
   and enter this phrase. Without the phrase, that backup can't be opened.
================================================================================
`;
  };

  const handleDownload = () => {
    const doc = buildDocument();
    const blob = new Blob([doc], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sarvam-vault-passphrase-kit-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast("Backup passphrase kit downloaded");
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(fullPhrase);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast("Backup passphrase copied");
  };

  return (
    <div className={s.modalBackdrop} onClick={onClose}>
      <div
        className={`${s.modal} max-w-[520px] p-6 sm:p-7`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-tint-peach text-fg">
              <AppIcon name="security" size={18} />
            </span>
            <div>
              <h2 className="text-base font-bold text-fg">Backup Passphrase Kit</h2>
              <p className="text-xs text-muted">A strong passphrase for encrypted backups, to keep offline</p>
            </div>
          </div>
          <button type="button" className={s.btnGhost} onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-line bg-surface-muted/40 p-4 text-xs leading-relaxed text-muted">
            <span className="font-semibold text-fg">How to use it:</span> enter this phrase as the passphrase in More › Export encrypted backup. Only backups made with it open with it. It doesn&apos;t unlock the Vault or replace your master password.
          </div>

          <div>
            <div className="text-xs font-semibold text-fg mb-2">12-word backup passphrase:</div>
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface p-4 font-mono text-xs">
              {mnemonic.map((word, i) => (
                <div key={i} className="flex items-center gap-1.5 text-muted">
                  <span className="w-5 text-[10px] text-muted/60">{i + 1}.</span>
                  <span className="font-bold text-fg">{word}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end text-xs text-muted">
            <button
              type="button"
              onClick={handleCopy}
              className="font-semibold text-accent hover:underline"
            >
              {copied ? "Copied!" : "Copy Words"}
            </button>
          </div>

          <div className="pt-2 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              className={s.btnGhost}
              onClick={onClose}
            >
              Close
            </button>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold text-on-accent hover:opacity-90 active:scale-95 transition-all shadow-sm"
              onClick={handleDownload}
            >
              <AppIcon name="download" size={14} />
              <span>Download kit (.txt)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
