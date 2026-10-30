"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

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

    setLoading(false);

    if (res?.error) {
      // The rate limit's own message (lib/auth.ts); anything else stays generic.
      setError(res.error.startsWith("Too many") ? res.error : "Invalid email or password");
      return;
    }
    router.push("/fitness");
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
        {/* eslint-disable-next-line @next/next/no-img-element -- static asset from Cashew's build */}
        <img src="/cashew/assets/assets/landing/Graph.png" alt="" width={260} height={260} className="mx-auto mb-6 h-auto w-[min(260px,70vw)]" />
        <h1 className="text-center text-[32px] font-bold leading-tight text-fg">Welcome back</h1>
        <p className="mt-2 text-center text-base text-muted">Sign in to your Personal Dashboard</p>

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
          <input required name="password" type="password" placeholder="Password" defaultValue={DEV_LOGIN?.password} autoComplete="current-password" aria-label="Password" className={field} />

          <span className="ml-2 mt-3 block text-sm text-accent">Forgot password?</span>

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

        <span className="mt-8 block text-center text-xs text-muted">Personal Dashboard · sarvam-maya-core</span>
      </div>
    </div>
  );
}
