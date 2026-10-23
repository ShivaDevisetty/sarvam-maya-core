"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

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

  return (
    <div className="flex min-h-screen items-center justify-center bg-transparent px-4">
      <div className="m-5 w-full max-w-[380px] rounded-[32px] border border-glass/80 bg-glass/55 p-8 shadow-[0_30px_80px_color-mix(in_oklab,var(--text)_18%,transparent)] backdrop-blur-2xl">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-[22px] bg-accent text-on-accent shadow-lg shadow-accent/25">
          <span className="text-xl font-black">P</span>
        </div>
        <h1 className="text-center text-3xl font-black text-gray-900">
          Sign In
        </h1>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col">
          <input
            required
            name="email"
            type="email"
            placeholder="E-mail"
            autoComplete="email"
            className="mt-4 rounded-[20px] border border-glass/80 bg-glass/65 px-5 py-4 text-sm shadow-inner shadow-white/80 outline-none placeholder:text-gray-400 focus:border-accent focus:bg-white"
          />
          <input
            required
            name="password"
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            className="mt-4 rounded-[20px] border border-glass/80 bg-glass/65 px-5 py-4 text-sm shadow-inner shadow-white/80 outline-none placeholder:text-gray-400 focus:border-accent focus:bg-white"
          />

          <span className="ml-2 mt-2 block">
            <span className="text-[11px] text-accent">Forgot Password?</span>
          </span>

          {error && (
            <p role="alert" className="mt-3 text-center text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mx-auto my-5 block w-full rounded-[20px] bg-accent py-4 font-bold text-on-accent shadow-lg shadow-accent/25 hover:-translate-y-0.5 hover:shadow-accent/35 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <span className="mt-4 block text-center text-[9px] text-gray-400">
          Personal Dashboard - sarvam-maya-core
        </span>
      </div>
    </div>
  );
}
