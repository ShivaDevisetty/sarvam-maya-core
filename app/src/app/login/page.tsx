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
      setError("Invalid email or password");
      return;
    }
    router.push("/fitness");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#eef3fa]">
      <div className="m-5 w-full max-w-[380px] rounded-[40px] border-[5px] border-white bg-gradient-to-b from-white to-[#f4f7fb] p-8 shadow-[0_30px_30px_-20px_rgba(133,189,215,0.88)]">
        <h1 className="text-center text-3xl font-black text-[#1089d3]">
          Sign In
        </h1>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col">
          <input
            required
            name="email"
            type="email"
            placeholder="E-mail"
            autoComplete="email"
            className="mt-4 rounded-[20px] border-2 border-transparent bg-white px-5 py-4 text-sm shadow-[#cff0ff_0px_10px_10px_-5px] outline-none placeholder:text-gray-400 focus:border-[#12b1d1]"
          />
          <input
            required
            name="password"
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            className="mt-4 rounded-[20px] border-2 border-transparent bg-white px-5 py-4 text-sm shadow-[#cff0ff_0px_10px_10px_-5px] outline-none placeholder:text-gray-400 focus:border-[#12b1d1]"
          />

          <span className="ml-2 mt-2 block">
            <span className="text-[11px] text-[#09f]">Forgot Password?</span>
          </span>

          {error && (
            <p role="alert" className="mt-3 text-center text-sm text-red-500">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mx-auto my-5 block w-full rounded-[20px] bg-gradient-to-r from-[#1089d3] to-[#12b1d1] py-4 font-bold text-white shadow-[rgba(133,189,215,0.88)_0px_20px_10px_-15px] transition-transform duration-200 ease-in-out hover:scale-[1.03] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <span className="mt-4 block text-center text-[9px] text-gray-400">
          Personal Dashboard - self-hosted
        </span>
      </div>
    </div>
  );
}
