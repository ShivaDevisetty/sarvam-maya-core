"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { AppIcon } from "@/components/icons/AppIcon";
import { KeyRound } from "@/components/icons/lucide";
import { MacCard, MacField, useInSettingsPanel } from "@/components/settings/MacControls";
import { MIN_PASSWORD_LENGTH, newPasswordProblem } from "@/lib/admins";
import type { UserRole } from "@/lib/auth";

const EMPTY = { currentPassword: "", newPassword: "", confirm: "" };

// Settings > Security for the admin, /account for a member. A change ends every sign-in, so this device
// signs straight back in with the new password. The role comes down from the page, so a member's HTML never holds
// the Vault notice: only the admin has a Vault.
export function ChangePasswordCard({ role }: { role: UserRole }) {
  const inPanel = useInSettingsPanel();
  const [form, setForm] = useState(EMPTY);
  const [formKey, setFormKey] = useState(0);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  const newProblem = form.newPassword ? newPasswordProblem(form.currentPassword, form.newPassword) : null;
  const confirmProblem = form.confirm && form.confirm !== form.newPassword ? "The new passwords don't match." : null;
  const ready = form.currentPassword && form.newPassword && form.confirm && !newProblem && !confirmProblem;
  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setMessage(null);
    setForm((current) => ({ ...current, [key]: value }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage({ text: result.error, ok: false });
        return;
      }
      const signedIn = await signIn("credentials", { email: result.email, password: form.newPassword, redirect: false });
      if (signedIn?.error) {
        window.location.href = "/login";
        return;
      }
      setForm(EMPTY);
      setFormKey((key) => key + 1); // the fields keep their own text, so a new key empties them
      setMessage({ text: "Password changed. Your other devices have been signed out.", ok: true });
    } catch {
      setMessage({ text: "Couldn't change the password. Try again.", ok: false });
    } finally {
      setSaving(false);
    }
  }

  return (
    <MacCard title="Password" description="Changing it signs you out on your other devices.">
      <form key={formKey} onSubmit={submit} className={`space-y-4 ${inPanel ? "px-5 py-3 sm:px-10" : "p-4"}`}>
        <MacField
          label="Current password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          onChange={set("currentPassword")}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <MacField
              label="New password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
              onChange={set("newPassword")}
            />
            {newProblem && <p role="alert" className="mt-1 text-xs font-medium text-danger">{newProblem}</p>}
          </div>
          <div>
            <MacField
              label="Confirm new password"
              name="confirm"
              type="password"
              autoComplete="new-password"
              required
              onChange={set("confirm")}
            />
            {confirmProblem && <p role="alert" className="mt-1 text-xs font-medium text-danger">{confirmProblem}</p>}
          </div>
        </div>
        {role === "ADMIN" && (
          <p className="flex items-start gap-2 rounded-2xl bg-tint-peach p-3 text-xs font-medium text-fg">
            <AppIcon name="warning" size={15} className="mt-px shrink-0" />
            <span>Note: This updates your account sign-in password. Your Vault master password is separate and stays the same.</span>
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span role="status" className={`text-xs font-medium ${message?.ok === false ? "text-danger" : "text-muted"}`}>{message?.text}</span>
          <button
            type="submit"
            disabled={!ready || saving}
            className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <KeyRound size={14} />
            {saving ? "Changing…" : "Change password"}
          </button>
        </div>
      </form>
    </MacCard>
  );
}
