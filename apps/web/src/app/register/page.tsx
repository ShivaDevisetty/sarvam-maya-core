"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, TriangleAlert } from "@/components/icons/lucide";
import { AuthShell } from "@/components/brand/AuthShell";
import { inviteFromText } from "@/lib/invitesCore";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteParam = searchParams.get("invite") || "";

  const [inviteToken, setInviteToken] = useState(inviteParam);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [pasted, setPasted] = useState("");
  const [pasteError, setPasteError] = useState("");

  // Opened without an invite (the sign-in page's link, the phone app): paste the link or code the admin sent.
  function continueWithPasted(e: React.FormEvent) {
    e.preventDefault();
    const code = inviteFromText(pasted);
    if (!code) { setPasteError("That isn't an invite link or code. Paste the whole link your admin sent you."); return; }
    router.replace(`/register?invite=${encodeURIComponent(code)}`);
  }

  useEffect(() => {
    if (inviteParam) {
      setInviteToken(inviteParam);
    }
  }, [inviteParam]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!inviteToken.trim()) {
      setError("An invite token is strictly required to join. Public signups are closed.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please verify both fields.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteToken: inviteToken.trim(),
          name,
          email,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Registration failed");
      }

      setSuccess("Account successfully provisioned! Redirecting to login…");
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  const field =
    "mt-3 w-full rounded-[15px] bg-surface-muted px-5 py-4 text-base text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent";

  return (
    <AuthShell>
      <div>
        <div>
          <p className="text-[11px] font-semibold tracking-[0.22em] text-accent">YOU WERE INVITED</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-tight text-fg">Join Sarvix Core</h1>
          <p className="mt-1 text-sm text-muted">One ecosystem. Every part of your life.</p>
        </div>

        {!inviteParam && !inviteToken ? (
          <form onSubmit={continueWithPasted} className="mt-7 flex flex-col">
            <label htmlFor="invite-paste" className="mb-2 text-xs font-semibold text-fg">Your invite link</label>
            <input
              id="invite-paste"
              value={pasted}
              onChange={(e) => { setPasted(e.target.value); setPasteError(""); }}
              placeholder="Paste the link or code your admin sent"
              autoComplete="off"
              spellCheck={false}
              className="rounded-2xl bg-surface-muted px-5 py-3.5 text-base text-fg outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
            />
            {pasteError && <p role="alert" className="mt-2 text-xs font-medium text-danger">{pasteError}</p>}
            <button type="submit" disabled={!pasted.trim()}
              className="sx-press mt-5 w-full rounded-full bg-[var(--btn-bg)] py-4 text-base font-semibold text-[var(--btn-fg)] disabled:cursor-not-allowed disabled:opacity-60">
              Continue
            </button>
            <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
              <TriangleAlert size={16} className="mt-0.5 shrink-0" />
              <span>Accounts are by invitation only. No invite yet? Ask your admin to send you one from Users &amp; Access.</span>
            </p>
            <p className="mt-4 text-center text-sm text-muted">
              Already have an account? <Link href="/login" className="font-semibold text-accent">Sign in</Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-6 flex flex-col">
            <div className="rounded-xl border border-line/60 bg-surface-muted/50 p-3 text-xs text-muted">
              <span className="font-semibold text-fg">1-Time Token Attached:</span>{" "}
              <span className="font-mono text-[11px] opacity-80">{inviteToken.slice(0, 16)}…</span>
            </div>

            <input
              required
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={field}
            />

            <input
              required
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
            />

            <input
              required
              type="password"
              placeholder="Master Password (min 8 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />

            <input
              required
              type="password"
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={field}
            />

            {error && (
              <p role="alert" className="mt-4 text-center text-xs font-medium text-danger">
                {error}
              </p>
            )}

            {success && (
              <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold text-fg">
                <CheckCircle2 size={16} className="text-accent" />
                <span>{success}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-6 block w-full rounded-[20px] bg-accent py-4 text-base font-semibold text-on-accent transition-all duration-150 hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 shadow-sm"
            >
              {loading ? "Creating Account…" : "Accept Invite & Create Account"}
            </button>

            <div className="mt-5 text-center">
              <Link href="/login" className="text-xs font-medium text-muted hover:text-accent transition-colors">
                Already have an account? Sign In
              </Link>
            </div>
          </form>
        )}

      </div>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-sm font-medium text-muted animate-pulse">Loading registration…</p>
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}

