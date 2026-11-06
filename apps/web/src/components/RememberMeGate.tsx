"use client";

import { useEffect } from "react";
import { signOut } from "next-auth/react";

// "Remember me" left unticked at sign-in: the sign-in still lasts 30 days, so this device also gets a browser-session
// cookie, which the browser drops when it closes. Opening the app with the flag set and that cookie gone signs out.
export const FORGET_KEY = "sarvix.forget";
export const OPEN_COOKIE = "sarvix_open";

export function RememberMeGate() {
  useEffect(() => {
    let forget = false;
    try { forget = localStorage.getItem(FORGET_KEY) === "1"; } catch {}
    if (forget && !document.cookie.split("; ").some((c) => c.startsWith(`${OPEN_COOKIE}=`))) {
      try { localStorage.removeItem(FORGET_KEY); } catch {}
      void signOut({ callbackUrl: "/login" });
    }
  }, []);
  return null;
}
