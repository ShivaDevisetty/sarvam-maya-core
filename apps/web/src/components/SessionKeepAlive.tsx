"use client";

import { useEffect } from "react";

const KEY = "session.renewed";
const DAY = 24 * 60 * 60_000;

// Slides the 30-day sign-in forward at most once a day per device. Only this request can: getServerSession can't set
// a cookie, so without it every device is signed out 30 days after signing in, however often it's used.
export function SessionKeepAlive() {
  useEffect(() => {
    let renewed = 0;
    try { renewed = Number(localStorage.getItem(KEY)) || 0; } catch {}
    if (Date.now() - renewed < DAY) return;
    fetch("/api/auth/session").then((res) => {
      if (!res.ok) return;
      try { localStorage.setItem(KEY, String(Date.now())); } catch {}
    }).catch(() => undefined);
  }, []);
  return null;
}
