"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/brand/AuthShell";
import { AppIcon } from "@/components/icons/AppIcon";
import { FORGET_KEY, OPEN_COOKIE } from "@/components/RememberMeGate";
import { PasswordField } from "@/components/ui/PasswordField";

// The seeded local user, for development only: production builds drop this, so no password reaches the public page.
const DEV_LOGIN = process.env.NODE_ENV === "development" ? { email: "admin@dashboard.local", password: "changeme-admin" } : null;

export default function LoginPage() {
  const router = useRouter();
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

  async function handleDemoSignIn() {
    setLoading(true);
    setError("");
    const res = await signIn("credentials", { ...DEV_LOGIN, redirect: false });
    setLoading(false);
    if (res?.error) {
      setError(res.error.startsWith("Too many") ? res.error : "Invalid email or password");
      return;
    }
    router.push("/fitness");
  }

  // The coral panel and stag come from AuthShell; here, the form: filled rounded fields with an icon each.
  const field = "rounded-2xl bg-surface-muted py-3.5 pl-12 pr-5 text-base text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent";
  const icon = "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted";
  return (
    <AuthShell>
        <p className="text-[11px] font-semibold tracking-[0.22em] text-accent">GOOD TO SEE YOU AGAIN</p>
        <h1 className="mt-2 text-[32px] font-semibold leading-tight text-fg">Welcome back</h1>
        <p className="mt-1.5 text-sm text-muted">Sign in to Sarvix Core.</p>

        {DEV_LOGIN && (
          <div className="mt-6 rounded-2xl border border-line bg-surface-muted/70 p-4 text-center">
            <p className="text-xs font-semibold text-fg">Local development</p>
            <p className="mt-0.5 text-[11px] text-muted">Signs in as the seeded admin</p>
            <button
              type="button"
              disabled={loading}
              onClick={handleDemoSignIn}
              className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-container py-2.5 text-xs font-bold text-on-container hover:opacity-90 transition-all shadow-sm"
            >
              {loading ? "Signing in..." : "1-Click Demo Sign In"}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} onKeyUp={(e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false)} className="mt-7 flex flex-col">
          <label htmlFor="login-email" className="mb-2 text-xs font-semibold text-fg">Email</label>
          <span className="relative block">
            <AppIcon name="mail" size={18} className={icon} />
            <input id="login-email" required name="email" type="email" placeholder="you@example.com" defaultValue={DEV_LOGIN?.email} autoComplete="email" aria-label="Email" className={`w-full ${field}`} />
          </span>

          <span className="mb-2 mt-5 flex items-center justify-between gap-3">
            <label htmlFor="login-password" className="text-xs font-semibold text-fg">Password</label>
            <Link href="/recover" className="text-xs font-semibold text-accent">Forgot password?</Link>
          </span>
          <span className="relative block [&_button]:mt-0">
            <AppIcon name="lock" size={18} className={`${icon} z-10`} />
            <PasswordField id="login-password" required name="password" placeholder="Your password" defaultValue={DEV_LOGIN?.password} autoComplete="current-password" aria-label="Password" className={field} />
          </span>
          {capsLock && <p className="mt-2 text-xs font-medium text-danger">Caps Lock is on.</p>}

          <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-fg">
            <input type="checkbox" name="remember" defaultChecked className="h-4 w-4 accent-[var(--accent)]" />
            Remember me on this device
          </label>

          {error && (
            <p role="alert" className="mt-3 text-center text-sm font-medium text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="sx-press mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--btn-bg)] py-4 text-base font-semibold text-[var(--btn-fg)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
            {!loading && <AppIcon name="arrow-right" size={18} />}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Got an invite? <Link href="/register" className="font-semibold text-accent">Create your account</Link>
        </p>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted">
          <AppIcon name="security" size={14} /> Private. Only your own account signs in here.
        </p>
    </AuthShell>
  );
}
