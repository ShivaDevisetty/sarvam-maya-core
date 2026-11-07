"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { SarvixStag, SarvixWordmark } from "@/components/brand/SarvixLockup";
import { FORGET_KEY, OPEN_COOKIE } from "@/components/RememberMeGate";
import { PasswordField } from "@/components/ui/PasswordField";

// The seeded local user, for development only: production builds drop this, so no password reaches the public page.
const DEV_LOGIN = process.env.NODE_ENV === "development" ? { email: "admin@dashboard.local", password: "changeme-admin" } : null;

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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

  // Cashew's first screen: its illustration, a large bold title and filled rounded fields. The picture comes from
  // Cashew's own web build (public/cashew, credited there and in Settings > Credits).
  const field = "mt-3 rounded-[15px] bg-surface-muted px-5 py-4 text-base text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent";
  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 grid justify-items-center gap-4 text-fg">
          <SarvixStag size={104} alt="Sarvix Core" />
          <SarvixWordmark large centered />
        </div>
        <h1 className="text-center text-[32px] font-bold leading-tight text-fg">Welcome back</h1>
        <p className="mt-2 text-center text-base text-muted">Sign in to Sarvix Core</p>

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

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col">
          <input required name="email" type="email" placeholder="Email" defaultValue={DEV_LOGIN?.email} autoComplete="email" aria-label="Email" className={field} />
          <PasswordField required name="password" placeholder="Password" defaultValue={DEV_LOGIN?.password} autoComplete="current-password" aria-label="Password" className={field} />

          <div className="mt-3 flex items-center justify-between gap-3 px-2 text-sm">
            <label className="flex cursor-pointer items-center gap-2 text-fg">
              <input type="checkbox" name="remember" defaultChecked className="h-4 w-4 accent-[var(--accent)]" />
              Remember me
            </label>
            <Link href="/recover" className="text-accent">Forgot password?</Link>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-center text-sm font-medium text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 block w-full rounded-[20px] bg-accent py-4 text-base font-semibold text-on-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Got an invite? <Link href="/register" className="font-semibold text-accent">Create your account</Link>
        </p>

      </div>
    </div>
  );
}
