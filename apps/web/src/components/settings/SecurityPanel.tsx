"use client";

import { useState } from "react";
import { ChevronRight, Download, KeyRound, Lock, LockKeyhole, LogOut, Trash2 } from "@/components/icons/lucide";
import { ActionRow, MacCard, UnavailableRow } from "@/components/settings/MacControls";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { ViewPasswordCard } from "@/components/settings/ViewPasswordCard";
import { signOutAndClear } from "@/lib/signOutClean";

// Privacy & Security: password, sign out everywhere and, for the admin, the Vault's own keys; then what the app can't do
// yet, shown as such. The admin's Settings and a member's Account both use it. The PIN and two-factor rows went on
// 2026-11-20 (nothing asked for the PIN and sign-in never used the 2FA flag): two-step sign-in is a placeholder.
export function SecurityPanel({ role }: { role: "ADMIN" | "MEMBER" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function signOutEverywhere() {
    if (!confirm("Sign out on every device, this one too? You'll sign in again.")) return;
    setBusy(true);
    const res = await fetch("/api/user/sign-out-everywhere", { method: "POST" }).catch(() => null);
    if (res?.ok) return void signOutAndClear();
    setBusy(false);
    setError("Couldn't sign out everywhere. Try again.");
  }
  const admin = role === "ADMIN";
  return (
    <>
      <MacCard>{/* the card has its own "Password" heading */}
        <ChangePasswordCard role={role} />
      </MacCard>
      <MacCard title="Signing in">
        <ActionRow icon={LogOut} title="Sign out everywhere" sub="Ends every session on every device, this one too"
          right={<button type="button" disabled={busy} onClick={() => void signOutEverywhere()} className="shrink-0 rounded-full bg-container/60 px-4 py-2 text-sm font-semibold text-expense disabled:opacity-50">{busy ? "…" : "Sign out"}</button>} />
        {error && <p role="alert" className="px-5 text-sm text-danger sm:px-10">{error}</p>}
        <UnavailableRow icon={LockKeyhole} title="Two-step sign-in" reason="A second step after your password. On Planned Features" />
        <UnavailableRow icon={KeyRound} title="Passkey for signing in" reason={admin ? "On Planned Features. The Vault's own passkeys are in Vault security" : "On Planned Features"} />
      </MacCard>
      {admin && <ViewPasswordCard />}
      {admin && (
        <MacCard title="Vault">
          <ActionRow icon={Lock} title="Vault security" sub="Master password, passkeys and recovery kit, in Vault" href="/vault" right={<ChevronRight size={22} className="shrink-0 text-fg/60" />} />
        </MacCard>
      )}
      <MacCard title="Your account">
        <UnavailableRow icon={Download} title="Download all my data" reason={admin ? "On Planned Features. Sync & Backup has a zip of your records" : "On Planned Features"} />
        <UnavailableRow icon={Trash2} title="Delete my account" reason="On Planned Features" />
      </MacCard>
    </>
  );
}
