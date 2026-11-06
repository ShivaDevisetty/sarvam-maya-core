"use client";

import Link from "next/link";
import { useState } from "react";
import { SarvixStag } from "@/components/brand/SarvixLockup";
import { PasswordField } from "@/components/ui/PasswordField";
import { MIN_PASSWORD_LENGTH } from "@/lib/admins";

// Forgot password: the admin sets a new password with the recovery key kept in Vercel (POST /api/recover). Members
// have no key; their admin helps them instead.
export default function RecoverPage() {
  const [error, setError] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? ""), confirm = String(form.get("confirm") ?? "");
    if (password !== confirm) return setError("The two passwords don't match.");
    setError("");
    setLoading(true);
    const res = await fetch("/api/recover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: form.get("key"), password }) }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setLoading(false);
    if (!res?.ok) return setError(body?.error ?? "Couldn't reach the server. Check your connection and try again.");
    setDone(body.email);
  }

  const field = "mt-3 rounded-[15px] bg-surface-muted px-5 py-4 text-base text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent";
  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 grid justify-items-center"><SarvixStag size={72} alt="Sarvix Core" /></div>
        <h1 className="text-center text-[28px] font-bold leading-tight text-fg">Reset admin password</h1>
        <p className="mt-2 text-center text-sm text-muted">Use the recovery key saved in your Vercel settings. Members: ask your admin for help.</p>

        {done ? (
          <div role="status" className="mt-8 rounded-2xl bg-surface-muted p-5 text-center">
            <p className="font-semibold text-fg">Password changed.</p>
            <p className="mt-1 text-sm text-muted">Sign in as <span className="font-semibold text-fg">{done}</span> with your new password. Other devices have been signed out.</p>
            <Link href="/login" className="mt-4 block rounded-[20px] bg-accent py-3 font-semibold text-on-accent">Go to sign in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 flex flex-col">
            <PasswordField required name="key" placeholder="Recovery key" autoComplete="off" aria-label="Recovery key" className={field} />
            <PasswordField required name="password" placeholder={`New password (${MIN_PASSWORD_LENGTH}+ characters)`} minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" aria-label="New password" className={field} />
            <PasswordField required name="confirm" placeholder="New password again" autoComplete="new-password" aria-label="New password again" className={field} />
            {error && <p role="alert" className="mt-3 text-center text-sm font-medium text-danger">{error}</p>}
            <button type="submit" disabled={loading} className="mt-6 block w-full rounded-[20px] bg-accent py-4 text-base font-semibold text-on-accent disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? "Saving..." : "Set new password"}
            </button>
            <Link href="/login" className="mt-4 text-center text-sm text-accent">Back to sign in</Link>
          </form>
        )}
      </div>
    </div>
  );
}
