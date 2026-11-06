"use client";

import { useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";

// A password input with an eye button that shows what was typed, for catching typos. Used by sign-in and recovery.
export function PasswordField({ className, ...input }: React.InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <input {...input} type={shown ? "text" : "password"} className={`block w-full pr-14 ${className ?? ""}`} />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="absolute right-2 top-1/2 mt-1.5 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg"
      >
        <AppIcon name={shown ? "eye-off" : "eye"} size={20} />
      </button>
    </span>
  );
}
