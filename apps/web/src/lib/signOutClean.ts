"use client";

import { signOut } from "next-auth/react";

// Every sign-out goes through here (ADR 0015): the service worker's caches are emptied first, so nothing this app kept
// stays on a shared phone. They hold only public files today; this keeps it so if that ever changes.
// Bill alerts are switched off on this device too (the server forgets it, then the browser does), or the next person
// holding the phone would keep seeing this account's bill names and amounts.
export async function signOutAndClear(callbackUrl = "/login") {
  try {
    const push = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();
    if (push) {
      await fetch("/api/notifications/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: push.endpoint }),
        signal: AbortSignal.timeout(3000), // offline: don't hold up signing out
      }).catch(() => undefined);
      await push.unsubscribe();
    }
  } catch {
    // Push may be unsupported or blocked; signing out still goes ahead.
  }
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_CACHES" });
    if ("caches" in window) await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
  } catch {
    // Storage may be blocked (private mode); signing out still goes ahead.
  }
  // Until 2026-11-19 Settings ran an embedded budget app (ADR 0019), which kept its own database (IndexedDB) and settings (localStorage "flutter.*")
  // in each browser. Signing out still clears whatever it left; the app itself uses no IndexedDB, so every database here is that app's.
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("flutter.")) localStorage.removeItem(key);
    const dbs = (await indexedDB.databases?.()) ?? [];
    await Promise.all(dbs.map((db) => db.name && new Promise((done) => { const req = indexedDB.deleteDatabase(db.name!); req.onsuccess = req.onerror = req.onblocked = () => done(null); })));
  } catch {
    // Storage may be blocked (private mode); signing out still goes ahead.
  }
  await signOut({ callbackUrl });
}
