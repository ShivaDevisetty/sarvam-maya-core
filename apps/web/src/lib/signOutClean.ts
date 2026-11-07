"use client";

import { signOut } from "next-auth/react";

// Every sign-out goes through here (ADR 0015): the service worker's caches are emptied first, so nothing this app kept
// stays on a shared phone. They hold only public files today; this keeps it so if that ever changes.
export async function signOutAndClear(callbackUrl = "/login") {
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_CACHES" });
    if ("caches" in window) await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
  } catch {
    // Storage may be blocked (private mode); signing out still goes ahead.
  }
  await signOut({ callbackUrl });
}
