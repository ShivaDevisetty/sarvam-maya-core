"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { AuthCard, authButton, authField as field, authFieldIcon as icon } from "@/components/brand/AuthCard";
import { AppIcon } from "@/components/icons/AppIcon";
import { FORGET_KEY, OPEN_COOKIE } from "@/components/RememberMeGate";
import { PasswordField } from "@/components/ui/PasswordField";

// Sign in (2026-11-22), in the centred card it shares with sign-up (components/brand/AuthCard.tsx). Only real sign-in: email and password through NextAuth's credentials provider (lib/auth.ts), with its rate
// limit, Remember me and the recovery and invite links; no demo account and no seeded password in the page.
export default function LoginPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const formData = new FormData(e.currentTarget);
    setLoading(true);
    const res = await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirect: false,
    });

    if (res?.error) {
      setLoading(false);
      // The rate limit's own message (lib/auth.ts); anything else stays generic.
      setError(res.error.startsWith("Too many") ? res.error : "Invalid email or password");
      return;
    }
    // Signed in: the button stays busy through the trusted-browser call and the page load that follows.
    // Remember me ticked: this browser is trusted past the per-email sign-in lock (lib/trustedDevice.ts). Unticked:
    // RememberMeGate signs this device out once the browser has been closed.
    if (formData.get("remember")) await fetch("/api/user/device", { method: "POST" }).catch(() => undefined);
    try {
      if (formData.get("remember")) localStorage.removeItem(FORGET_KEY);
      else { localStorage.setItem(FORGET_KEY, "1"); document.cookie = `${OPEN_COOKIE}=1; path=/; SameSite=Lax`; }
    } catch { /* storage blocked: the 30-day sign-in stays */ }
    // A full load, with the startup screen allowed again, so signing in shows it while the app loads (AppSplash).
    try { sessionStorage.removeItem("sarvix.splash"); } catch {}
    window.location.assign("/fitness");
  }

  return (
    <AuthCard>
      <h1 className="mt-8 text-[34px] font-semibold leading-tight text-fg">Welcome back</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">Your money, plans and papers, in one private place. Sign in to pick up where you left off.</p>

      <form onSubmit={handleSubmit} onKeyUp={(e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false)} className="mt-7 flex flex-col">
        <label htmlFor="login-email" className="mb-2 text-sm font-medium text-fg">Your email</label>
        <span className="relative block">
          <AppIcon name="mail" size={18} className={icon} />
          <input id="login-email" required name="email" type="email" placeholder="you@example.com" autoComplete="email" aria-label="Email" className={field} />
        </span>

        <span className="mb-2 mt-5 flex items-center justify-between gap-3">
          <label htmlFor="login-password" className="text-sm font-medium text-fg">Password</label>
          <Link href="/recover" className="text-sm text-muted hover:text-accent">Forgot password?</Link>
        </span>
        <span className="relative block [&_button]:mt-0">
          <AppIcon name="lock" size={18} className={`${icon} z-10`} />
          <PasswordField id="login-password" required name="password" placeholder="Your password" autoComplete="current-password" aria-label="Password" className={field} />
        </span>
        {capsLock && <p className="mt-2 text-xs font-medium text-danger">Caps Lock is on.</p>}

        <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-fg">
          <input type="checkbox" name="remember" defaultChecked className="h-4 w-4 accent-[var(--accent)]" />
          Remember me on this device
        </label>

        {error && <p role="alert" className="mt-3 text-center text-sm font-medium text-danger">{error}</p>}

        <button type="submit" disabled={loading} className={authButton}>
          {loading ? "Signing in..." : "Sign in"}
          {!loading && <AppIcon name="arrow-right" size={18} />}
        </button>
      </form>

      {/* Prototype placeholders (ADR 0029, P01): no provider is set up and these never send anything. Email and password
          above is the only way in, and the invite rule stays as it is. */}
      <div className="mt-6 flex items-center gap-3 text-xs text-muted" aria-hidden="true"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <div className="mt-4 grid gap-2">
        {["Continue with Google", "Continue with Apple"].map((label) => (
          <button key={label} type="button" disabled aria-describedby="provider-note" className="min-h-[48px] w-full cursor-not-allowed rounded-full border border-border bg-surface-muted px-4 text-sm font-semibold text-muted">
            {label}
          </button>
        ))}
        <p id="provider-note" className="text-center text-xs text-muted">Placeholder: Google and Apple sign-in aren&apos;t connected.</p>
      </div>

      <p className="mt-7 text-center text-sm text-muted">
        Got an invite? <Link href="/register" className="font-semibold text-accent">Create your account</Link>
      </p>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted">
        <AppIcon name="security" size={14} /> Private. Only your own account signs in here.
      </p>
    </AuthCard>
  );
}
