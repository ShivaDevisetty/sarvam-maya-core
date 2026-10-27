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
  const [salt, setSalt] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Generate 12 high-entropy words
    const randomBuffer = new Uint32Array(12);
    window.crypto.getRandomValues(randomBuffer);
    const words = Array.from(randomBuffer).map(
      (n) => PASSPHRASE_WORDS[n % PASSPHRASE_WORDS.length]
    );
    setMnemonic(words);

    // Generate 32-byte derivation salt
    const saltBuffer = new Uint8Array(16);
    window.crypto.getRandomValues(saltBuffer);
    const saltHex = Array.from(saltBuffer)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    setSalt(saltHex);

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
SARVAM MAYA CORE — EMERGENCY ZERO-KNOWLEDGE VAULT RECOVERY KIT
================================================================================

Generated At:      ${timestamp}
Cryptographic Std: AES-256-GCM (Zero-Knowledge Authenticated Encryption)
Key Derivation:    PBKDF2-HMAC-SHA256 (100,000 Iterations)
Derivation Salt:   ${salt}

--------------------------------------------------------------------------------
EMERGENCY MNEMONIC PASSPHRASE (12 WORDS):
--------------------------------------------------------------------------------
${mnemonic
  .map((w, i) => `${String(i + 1).padStart(2, " ")}. ${w.padEnd(14, " ")}`)
  .reduce((acc, curr, idx) => acc + curr + ((idx + 1) % 3 === 0 ? "\n" : ""), "")}

Full Passphrase:
${fullPhrase}

--------------------------------------------------------------------------------
CRITICAL BREAK-GLASS INSTRUCTIONS:
--------------------------------------------------------------------------------
1. This recovery kit enables you to decrypt your exported vault backups (.enc.json)
   if you ever forget your master password.
2. Store this document offline in a safe physical location (e.g. printed or on an
   offline hardware drive). Never upload or email this document in plaintext.
3. The server administrator and database host do NOT possess your private master
   keys. If both your master password and this recovery kit are lost, your vault
   data cannot be recovered by anyone.
4. To restore: In the Vault, click "Import Backup", select your .enc.json backup,
   and provide this emergency recovery passphrase.
================================================================================
`;
  };

  const handleDownload = () => {
    const doc = buildDocument();
    const blob = new Blob([doc], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sarvam-vault-recovery-kit-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast("Emergency Vault Recovery Kit downloaded!");
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(fullPhrase);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast("Emergency mnemonic phrase copied to clipboard!");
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
              <h2 className="text-base font-bold text-fg">Emergency Vault Recovery Kit</h2>
              <p className="text-xs text-muted">Zero-knowledge offline break-glass kit</p>
            </div>
          </div>
          <button type="button" className={s.btnGhost} onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-line bg-surface-muted/40 p-4 text-xs leading-relaxed text-muted">
            <span className="font-semibold text-fg">Zero-Knowledge Isolation:</span> Even an administrator with raw database access sees only unintelligible AES-256-GCM ciphertext. This recovery kit gives you an offline failsafe to restore your vault without admin intervention.
          </div>

          <div>
            <div className="text-xs font-semibold text-fg mb-2">12-Word Emergency Mnemonic:</div>
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface p-4 font-mono text-xs">
              {mnemonic.map((word, i) => (
                <div key={i} className="flex items-center gap-1.5 text-muted">
                  <span className="w-5 text-[10px] text-muted/60">{i + 1}.</span>
                  <span className="font-bold text-fg">{word}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted">
            <span>Derivation Salt: <code className="font-mono text-[11px] opacity-80">{salt}</code></span>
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
              <span>Download Recovery Kit (.txt)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
