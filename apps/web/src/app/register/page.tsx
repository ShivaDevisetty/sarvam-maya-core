"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AuthCard, authButton, authField as field, authFieldIcon as icon } from "@/components/brand/AuthCard";
import { AppIcon } from "@/components/icons/AppIcon";
import { PasswordField } from "@/components/ui/PasswordField";
import { inviteFromText } from "@/lib/invitesCore";

// Sign up with an invite (2026-11-22), in the centred card it shares with sign-in (components/brand/AuthCard.tsx).
// Opened without an invite: paste the link or code the admin sent. With one: name, email and a password, sent to
// POST /api/auth/register, which checks the invite again; then on to sign in.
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
      setError("You need an invite to join. Paste the link your admin sent you.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords don't match.");
      return;
    }

    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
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
        throw new Error(data.error || "Your account couldn't be created. Try again.");
      }

      setSuccess("Your account is ready. Taking you to sign in…");
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Your account couldn't be created. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const label = "mb-2 text-sm font-medium text-fg";
  return (
    <AuthCard>
      <p className="mt-8 text-[11px] font-semibold tracking-[0.22em] text-accent">YOU WERE INVITED</p>
      <h1 className="mt-2 text-[34px] font-semibold leading-tight text-fg">Join Sarvix Core</h1>

      {!inviteParam && !inviteToken ? (
        <>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">Accounts are by invitation. Paste the link or code your admin sent you to create yours.</p>
          <form onSubmit={continueWithPasted} className="mt-7 flex flex-col">
            <label htmlFor="invite-paste" className={label}>Your invite link or code</label>
            <span className="relative block">
              <AppIcon name="link" size={18} className={icon} />
              <input id="invite-paste" value={pasted} onChange={(e) => { setPasted(e.target.value); setPasteError(""); }}
                placeholder="Paste the link or code" autoComplete="off" spellCheck={false} className={field} />
            </span>
            {pasteError && <p role="alert" className="mt-2 text-sm font-medium text-danger">{pasteError}</p>}
            <button type="submit" disabled={!pasted.trim()} className={authButton}>
              Continue
              <AppIcon name="arrow-right" size={18} />
            </button>
            <p className="mt-5 flex items-start gap-2 text-sm leading-relaxed text-muted">
              <AppIcon name="security" size={16} className="mt-0.5 shrink-0" />
              <span>No invite yet? Ask your admin to send you one from Users &amp; Access.</span>
            </p>
          </form>
        </>
      ) : (
        <>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">Create your account to accept the invite. You&apos;ll sign in with this email and password.</p>
          <form onSubmit={handleRegister} className="mt-6 flex flex-col">
            <p className="flex items-center gap-2 rounded-xl bg-surface-muted px-3.5 py-2.5 text-sm text-fg">
              <AppIcon name="check" size={16} className="shrink-0 text-income" />
              Invite attached
              <span className="ms-auto truncate font-mono text-xs text-muted">{inviteToken.slice(0, 12)}…</span>
            </p>

            <label htmlFor="register-name" className={`${label} mt-5`}>Your name</label>
            <span className="relative block">
              <AppIcon name="user" size={18} className={icon} />
              <input id="register-name" required name="name" type="text" autoComplete="name" placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </span>

            <label htmlFor="register-email" className={`${label} mt-5`}>Your email</label>
            <span className="relative block">
              <AppIcon name="mail" size={18} className={icon} />
              <input id="register-email" required name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
            </span>

            <label htmlFor="register-password" className={`${label} mt-5`}>Password</label>
            <span className="relative block [&_button]:mt-0">
              <AppIcon name="lock" size={18} className={`${icon} z-10`} />
              <PasswordField id="register-password" required name="password" autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
            </span>

            <label htmlFor="register-confirm" className={`${label} mt-5`}>Confirm password</label>
            <span className="relative block [&_button]:mt-0">
              <AppIcon name="lock" size={18} className={`${icon} z-10`} />
              <PasswordField id="register-confirm" required name="confirm" autoComplete="new-password" placeholder="Type it again" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={field} />
            </span>

            {error && <p role="alert" className="mt-4 text-center text-sm font-medium text-danger">{error}</p>}
            {success && (
              <p role="status" className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-fg">
                <AppIcon name="check" size={16} className="text-income" />{success}
              </p>
            )}

            <button type="submit" disabled={loading || !!success} className={authButton}>
              {loading ? "Creating your account…" : "Accept invite and create account"}
            </button>
          </form>
        </>
      )}

      <p className="mt-7 text-center text-sm text-muted">
        Already have an account? <Link href="/login" className="font-semibold text-accent">Sign in</Link>
      </p>
    </AuthCard>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-sm font-medium text-muted animate-pulse">Loading…</p>
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
