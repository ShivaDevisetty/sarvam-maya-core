"use client";

import { useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import { clearBiometric, hasBiometricRegistered, isBiometricSupported, registerBiometricUnlock, verifyBiometricUnlock } from "@/lib/webauthnVault";
import {
  changeVaultPassword, deviceSecret, hasDevicePin, keyInfo, masterPasswordProblem, PinGone, recoverVault, removeDevicePin, setDevicePin, setUpVault,
  unlockVault, unlockWithDeviceSecret, unlockWithPin, VaultRefused,
} from "./api";
import { PinPad } from "./PinPad";
import s from "./vault.module.css";

// The master password is used only in this browser (ADR 0014): it opens the vault key here, and the server gets an
// unlock proof derived from it. Setting it up shows a recovery key once; a passkey can open the vault on this device.

export type LockStatus = { blockedMinutes: number; keySetUp?: boolean; account?: string };
type Mode = "loading" | "unlock" | "legacy" | "setup" | "recovery-key" | "recover" | "pin" | "pin-setup";

const wordsOf = (account?: string) => (account ?? "").split(/[\s@._-]+/).filter(Boolean);
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
// The "vault unlock" sample's tall button, as Sarvix's black pill (its purple is the scheme here).
const primary = "sx-press flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[var(--btn-bg)] text-base font-semibold text-[var(--btn-fg)] disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted";

function Field({ label, value, onChange, autoComplete, error, autoFocus, mono }: {
  label: string; value: string; onChange: (v: string) => void; autoComplete: string; error?: boolean; autoFocus?: boolean; mono?: boolean;
}) {
  return (
    <label className="block w-full text-start">
      <span className="mb-1.5 block text-xs font-semibold text-muted">{label}</span>
      <input
        type={mono ? "text" : "password"}
        className={`${s.input} w-full ${error ? s.inputError : ""} ${mono ? "font-mono tracking-wider" : ""}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        spellCheck={false}
      />
    </label>
  );
}

// A new master password typed twice, with the rules shown as you type.
function NewPassword({ account, value, confirm, onValue, onConfirm, autoFocus = true }: {
  account?: string; value: string; confirm: string; onValue: (v: string) => void; onConfirm: (v: string) => void; autoFocus?: boolean;
}) {
  const problem = value ? masterPasswordProblem(value, wordsOf(account)) : null;
  return (
    <>
      <Field label="New master password" value={value} onChange={onValue} autoComplete="new-password" error={!!problem} autoFocus={autoFocus} />
      <p className={`-mt-3 w-full text-start text-xs ${problem ? "text-danger" : "text-muted"}`}>
        {problem ?? "At least 14 characters. A few unrelated words you'll remember works well."}
      </p>
      <Field label="Type it again" value={confirm} onChange={onConfirm} autoComplete="new-password" error={!!confirm && confirm !== value} />
    </>
  );
}
export const newPasswordReady = (value: string, confirm: string, account?: string) =>
  !!value && value === confirm && !masterPasswordProblem(value, wordsOf(account));

export function LockScreen({ status, onUnlocked }: { status: LockStatus; onUnlocked: () => void }) {
  const [mode, setMode] = useState<Mode>(status.keySetUp ? "unlock" : "loading");
  const [pw, setPw] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(status.blockedMinutes ? `Too many incorrect master passwords. Try again in ${status.blockedMinutes} minute${status.blockedMinutes === 1 ? "" : "s"}.` : "");
  const [busy, setBusy] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);
  const [bioRegistered, setBioRegistered] = useState(false);
  const [enableBio, setEnableBio] = useState(true);
  // The vault PIN on this device (ADR 0025): the PIN pad first when this device has one; after the master password,
  // an optional step to set one (the master password is kept in memory only for that step).
  const [pinHere, setPinHere] = useState(false);
  const [pinTyped, setPinTyped] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [pinShake, setPinShake] = useState(0);
  const heldPassword = useRef("");

  useEffect(() => {
    isBiometricSupported().then((ok) => { setBioSupported(ok); setBioRegistered(ok && hasBiometricRegistered()); });
    if (status.keySetUp && hasDevicePin()) { setPinHere(true); setMode("pin"); }
    if (!status.keySetUp) keyInfo().then((info) => {
      if (info.setUp && hasDevicePin()) { setPinHere(true); setMode("pin"); return; }
      setMode(info.setUp ? "unlock" : info.legacy ? "legacy" : "setup");
    }).catch(() => setMode("unlock"));
  }, [status.keySetUp]);

  async function run(work: () => Promise<void>, fallback: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await work(); } catch (e) { setError(message(e, fallback)); } finally { setBusy(false); }
  }

  const unlock = (e: React.FormEvent) => { e.preventDefault(); if (pw) run(async () => {
    const state = await unlockVault(pw);
    if (state === "setup") { setPw(""); setMode("setup"); return; }
    if (bioSupported && !bioRegistered && enableBio) {
      try { if (await registerBiometricUnlock(status.account || "admin", status.account || "admin", await deviceSecret(pw))) setBioRegistered(true); } catch { /* the password still works */ }
    }
    // No PIN on this device yet: choose one now (the master password is kept in memory for that step only).
    if (!pinHere) { heldPassword.current = pw; setPw(""); setFirstPin(""); setMode("pin-setup"); return; }
    setPw("");
    onUnlocked();
  }, "Couldn't open the vault").finally(() => setPw("")); };

  const unlockPin = (pin: string) => run(async () => {
    try {
      await unlockWithPin(pin);
      onUnlocked();
    } catch (e) {
      if (e instanceof PinGone) { setPinHere(false); setMode("unlock"); }
      else if (!(e instanceof VaultRefused)) setPinShake((n) => n + 1);
      throw e;
    }
  }, "Couldn't open the vault with the PIN");

  const finishPinSetup = () => { heldPassword.current = ""; setFirstPin(""); onUnlocked(); };
  const choosePin = (pin: string) => {
    if (!firstPin) { setFirstPin(pin); setError(""); return; }
    if (pin !== firstPin) { setFirstPin(""); setPinShake((n) => n + 1); setError("The two PINs didn't match. Choose it again."); return; }
    void run(async () => {
      await setDevicePin(heldPassword.current, pin);
      setPinHere(true);
      finishPinSetup();
    }, "Couldn't set the PIN");
  };
  const forgetPin = () => run(async () => { await removeDevicePin(); setPinHere(false); setMode("unlock"); }, "Couldn't remove the PIN");

  const unlockWithPasskey = () => run(async () => {
    const secret = await verifyBiometricUnlock();
    if (!secret) throw new Error("The passkey check was cancelled or isn't available.");
    if (!(await unlockWithDeviceSecret(secret))) {
      clearBiometric();
      setBioRegistered(false);
      throw new Error("This passkey was set up before the vault moved to browser encryption. Open it with your master password and turn the passkey on again.");
    }
    onUnlocked();
  }, "Couldn't open the vault with the passkey");

  const setUp = (e: React.FormEvent) => { e.preventDefault(); if (newPasswordReady(next, confirm, status.account)) run(async () => {
    setRecoveryKey(await setUpVault(next));
    setNext(""); setConfirm("");
    clearBiometric();
    setBioRegistered(false);
    setMode("recovery-key");
  }, "Couldn't set the master password"); };

  const recover = (e: React.FormEvent) => { e.preventDefault(); if (recoveryInput && newPasswordReady(next, confirm, status.account)) run(async () => {
    await recoverVault(recoveryInput, next);
    clearBiometric(); // the passkey held the old unlock proof
    setRecoveryInput(""); setNext(""); setConfirm("");
    onUnlocked();
  }, "Couldn't recover the vault"); };

  const download = () => {
    const text = `Sarvix vault recovery key\n\n${recoveryKey}\n\nIt opens your vault if you forget the master password. Keep it somewhere safe and offline; anyone with it and your sign-in can open the vault.\nSaved ${new Date().toISOString().slice(0, 10)}.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    Object.assign(document.createElement("a"), { href: url, download: "vault-recovery-key.txt" }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  // The sample's lock ring: a soft ring around a tinted circle, floating gently (theme/sarvix.css .sx-vault-ring).
  const header = (title: string, body: string, icon: IconName = "lock") => (
    <>
      <div aria-hidden="true" className="sx-vault-ring grid h-24 w-24 place-items-center rounded-full border-[3px] border-container p-1.5">
        <span className="grid h-full w-full place-items-center rounded-full bg-container text-accent"><AppIcon name={icon} size={32} /></span>
      </div>
      <div>
        <h2 className="text-[27px] font-semibold tracking-tight text-fg">{title}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
      </div>
    </>
  );
  const errorLine = error && <p className="w-full text-center text-xs font-medium text-danger" role="alert">{error}</p>;
  const card = "flex w-full max-w-[480px] flex-col items-center gap-6 rounded-card border border-line bg-surface px-6 py-8 text-center shadow-card sm:px-10";
  const promise = (text: string) => (
    <p className="flex items-center justify-center gap-2 text-[13px] text-muted"><AppIcon name="lock" size={14} className="text-accent" />{text}</p>
  );

  return (
    <div className="flex justify-center px-4 py-16">
      {mode === "loading" && <div className={card}>{header("Unlock your vault", "Checking how this vault opens…")}</div>}

      {(mode === "unlock" || mode === "legacy") && (
        <form onSubmit={unlock} className={card}>
          {mode === "unlock"
            ? header("Unlock your vault", pinHere ? "Enter your master password to open your Personal Vault." : "Enter your master password to open your Personal Vault. Next, choose a 4-digit PIN for this device.")
            : header("Open the vault once more", "The vault now encrypts in your browser. Open it with your current master password, then choose a new one of at least 14 characters.")}
          {mode === "unlock" && bioRegistered && (
            <>
              <button type="button" onClick={unlockWithPasskey} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-container py-2.5 text-sm font-semibold text-on-container shadow-sm transition-transform active:scale-95 disabled:opacity-50">
                <AppIcon name="privacy" size={18} />
                <span>{busy ? "Checking the passkey…" : "Open with passkey"}</span>
              </button>
              <span className="text-xs text-muted">or use your master password</span>
            </>
          )}
          <Field label={mode === "legacy" ? "Current master password" : "Master password"} value={pw} onChange={setPw} autoComplete="current-password" error={!!error} autoFocus={!bioRegistered} />
          {errorLine}
          {mode === "unlock" && pinHere && (
            <button type="button" className="text-xs font-semibold text-accent" onClick={() => { setError(""); setMode("pin"); }}>Use this device&apos;s PIN</button>
          )}
          {mode === "unlock" && bioSupported && !bioRegistered && (
            <label className="flex w-full cursor-pointer items-center gap-2 text-start text-xs text-muted">
              <input type="checkbox" checked={enableBio} onChange={(e) => setEnableBio(e.target.checked)} className="rounded border-line text-accent focus:ring-accent" />
              <span>Turn on passkey unlock on this device</span>
            </label>
          )}
          <button type="submit" className={primary} disabled={!pw || busy}>{busy ? "Opening…" : mode === "legacy" ? "Continue" : <>Open vault <AppIcon name="arrow-right" size={18} /></>}</button>
          {mode === "unlock" && (
            <button type="button" className="text-xs text-muted underline hover:text-fg" onClick={() => { setError(""); setMode("recover"); }}>
              Forgot it? Use your recovery key
            </button>
          )}
          {promise("Your passwords are sealed in this browser; the server never sees them")}
        </form>
      )}

      {mode === "pin" && (
        <div className={card}>
          {header("Unlock your vault", "Enter your 4-digit PIN to securely access your Personal Vault.")}
          <PinPad label="4-digit vault PIN" onComplete={unlockPin} onChange={setPinTyped} submitOnFill={false} disabled={busy} shake={pinShake} />
          <button type="button" className={primary} disabled={busy || pinTyped.length !== 4} onClick={() => unlockPin(pinTyped)}>
            {busy ? "Unlocking…" : <>Unlock vault <AppIcon name="arrow-right" size={18} /></>}
          </button>
          {promise("Your private space, protected by your PIN")}
          {errorLine}
          {bioRegistered && (
            <button type="button" onClick={unlockWithPasskey} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-container py-2.5 text-sm font-semibold text-on-container">
              <AppIcon name="privacy" size={18} />Open with passkey
            </button>
          )}
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs">
            <button type="button" className="font-semibold text-accent" onClick={() => { setError(""); setMode("unlock"); }}>Use master password</button>
            <button type="button" className="text-muted underline hover:text-fg" onClick={forgetPin} disabled={busy}>Remove the PIN from this device</button>
          </div>
          <span className="text-xs text-muted">5 wrong PINs remove it from this device. The vault locks after 10 minutes without use.</span>
        </div>
      )}

      {mode === "pin-setup" && (
        <div className={card}>
          {header(firstPin ? "Type it again" : "Choose your 4-digit PIN", firstPin ? "The same 4 digits, to be sure." : "From now on it opens the vault on this device. Your master password still opens it anywhere.", "security")}
          <PinPad key={firstPin ? "confirm" : "choose"} label={firstPin ? "Confirm the PIN" : "New vault PIN"} onComplete={choosePin} disabled={busy} shake={pinShake} />
          <p role="status" aria-live="polite" className="min-h-4 text-xs text-muted">{busy ? "Setting the PIN…" : ""}</p>
          {errorLine}
          {promise("The PIN works on this device only")}
          <button type="button" className="text-xs text-muted underline hover:text-fg" onClick={finishPinSetup} disabled={busy}>Not now</button>
        </div>
      )}

      {mode === "setup" && (
        <form onSubmit={setUp} className={card}>
          {header("Choose a master password", "It encrypts your passwords in this browser and is never sent anywhere. Next you'll get a recovery key, shown once.", "security")}
          <NewPassword account={status.account} value={next} confirm={confirm} onValue={setNext} onConfirm={setConfirm} />
          {errorLine}
          <button type="submit" className={primary} disabled={!newPasswordReady(next, confirm, status.account) || busy}>{busy ? "Setting it up…" : "Set master password"}</button>
        </form>
      )}

      {mode === "recovery-key" && (
        <div className={card}>
          {header("Save your recovery key", "If you forget the master password, this is the only way back into the vault. It is shown once and can't be shown again.", "security")}
          <p className="w-full select-all break-all rounded-xl bg-surface-muted px-4 py-3 font-mono text-base tracking-wider text-fg" aria-label="Recovery key">{recoveryKey}</p>
          <div className="flex w-full gap-2">
            <button type="button" className={`${s.btnGhost} flex-1 justify-center`} onClick={() => navigator.clipboard?.writeText(recoveryKey)}><AppIcon name="copy" size={14} /><span>Copy</span></button>
            <button type="button" className={`${s.btnGhost} flex-1 justify-center`} onClick={download}><AppIcon name="download" size={14} /><span>Download</span></button>
          </div>
          <label className="flex w-full cursor-pointer items-start gap-2 text-start text-xs text-muted">
            <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="mt-0.5 rounded border-line text-accent focus:ring-accent" />
            <span>I&apos;ve saved it somewhere safe and offline, away from this device.</span>
          </label>
          <button type="button" className={primary} disabled={!saved} onClick={() => { setRecoveryKey(""); onUnlocked(); }}>Open vault</button>
        </div>
      )}

      {mode === "recover" && (
        <form onSubmit={recover} className={card}>
          {header("Use your recovery key", "It opens the vault here so you can choose a new master password. Passkeys on your devices need turning on again afterwards.", "security")}
          <Field label="Recovery key" value={recoveryInput} onChange={setRecoveryInput} autoComplete="off" mono autoFocus />
          <NewPassword account={status.account} value={next} confirm={confirm} onValue={setNext} onConfirm={setConfirm} autoFocus={false} />
          {errorLine}
          <button type="submit" className={primary} disabled={!recoveryInput || !newPasswordReady(next, confirm, status.account) || busy}>{busy ? "Recovering…" : "Set new master password"}</button>
          <button type="button" className="text-xs text-muted underline hover:text-fg" onClick={() => { setError(""); setMode("unlock"); }}>Back</button>
        </form>
      )}
    </div>
  );
}

// Changing the master password from inside the open vault. Passkeys hold the old unlock proof, so they're turned off.
export function ChangeMasterDialog({ account, onClose, toast }: { account?: string; onClose: () => void; toast: (t: string) => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !newPasswordReady(next, confirm, account) || busy) return;
    setBusy(true);
    setError("");
    try {
      await changeVaultPassword(current, next);
      clearBiometric();
      toast("Master password changed. Turn passkey unlock on again on your devices.");
      onClose();
    } catch (err) {
      setError(message(err, "Couldn't change the master password"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={s.modalBackdrop} onClick={onClose}>
      <form className={`${s.modal} flex max-w-[420px] flex-col gap-4 p-6`} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h3 className="text-base font-bold text-fg">Change master password</h3>
        <Field label="Current master password" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />
        <NewPassword account={account} value={next} confirm={confirm} onValue={setNext} onConfirm={setConfirm} autoFocus={false} />
        {error && <p className="text-xs font-medium text-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={s.btnGhost} onClick={onClose}>Cancel</button>
          <button type="submit" className={s.btn} disabled={!current || !newPasswordReady(next, confirm, account) || busy}>{busy ? "Changing…" : "Change"}</button>
        </div>
      </form>
    </div>
  );
}
