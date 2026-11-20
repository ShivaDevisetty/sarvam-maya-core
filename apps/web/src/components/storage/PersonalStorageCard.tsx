"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { MacCard, useInSettingsPanel } from "@/components/settings/MacControls";
import { Badge, danger, primary, secondary } from "./ui";

type Status = { connected: boolean; provider: "google_drive" | null; email?: string };
const RESULTS: Record<string, { text: string; ok: boolean }> = {
  connected: { text: "Google Drive is connected.", ok: true },
  cancelled: { text: "Nothing changed: Google sign-in was cancelled.", ok: true },
};

// /account: a member's own Google Drive (ADR 0011). Their Fitness reports and Spending logos are stored there, never
// with the host; until it is connected, uploads ask for it. Connecting goes through Google's consent page and back
// here with ?drive=connected|cancelled|error.
export function PersonalStorageCard() {
  const inPanel = useInSettingsPanel();
  const [status, setStatus] = useState<Status | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => fetch("/api/storage/status").then((r) => (r.ok ? r.json() : Promise.reject())).then(setStatus, () => setMessage({ text: "Couldn't check your storage. Reload to try again.", ok: false }));
  useEffect(() => {
    load();
    const q = new URLSearchParams(window.location.search); // read after mount, so the server HTML stays the same
    const result = q.get("drive");
    if (result) setMessage(RESULTS[result] ?? { text: q.get("reason") ?? "Couldn't connect Google Drive.", ok: false });
  }, []);

  async function disconnect() {
    setBusy(true);
    const r = await fetch("/api/storage/drive", { method: "DELETE" }).catch(() => null);
    setBusy(false);
    setConfirming(false);
    if (!r?.ok) { setMessage({ text: "Couldn't disconnect. Try again.", ok: false }); return; }
    setMessage({ text: "Google Drive is disconnected. Your files are still in it.", ok: true });
    load();
  }

  return (
    <MacCard title="Your Google Drive" description="Files you upload are kept in your own Google Drive, in a sarvam-maya-core folder. The app can only see the files it puts there.">
      <div className={`space-y-3 ${inPanel ? "px-5 py-3 sm:px-10" : "p-4"}`}>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-container p-4 text-on-container">
          <AppIcon name="files" size={22} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Google Drive</p>
            <p className="truncate text-xs">{!status ? "Checking…" : status.connected ? status.email ?? "Connected" : "Not connected"}</p>
          </div>
          {status && (status.connected ? <Badge tone="ok">Connected</Badge> : <Badge tone="muted">Not connected</Badge>)}
        </div>

        {status && !status.connected && (
          <p className="rounded-2xl bg-tint-peach p-3 text-xs font-medium text-fg">
            Connect your Google Drive before uploading Fitness reports or account logos. It&apos;s free and stays yours.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span role="status" className={`text-xs font-medium ${message?.ok === false ? "text-danger" : "text-muted"}`}>{message?.text}</span>
          {status && (
            <div className="flex flex-wrap gap-2">
              {status.connected && !confirming && <button type="button" className={secondary} onClick={() => setConfirming(true)}>Disconnect</button>}
              {confirming && (
                <>
                  <button type="button" className={secondary} onClick={() => setConfirming(false)} disabled={busy}>Keep connected</button>
                  <button type="button" className={danger} onClick={disconnect} disabled={busy}>{busy ? "Disconnecting…" : "Disconnect Google Drive"}</button>
                </>
              )}
              {!confirming && <a className={status.connected ? secondary : primary} href="/api/storage/drive/connect">{status.connected ? "Reconnect" : "Connect Google Drive"}</a>}
            </div>
          )}
        </div>
        {confirming && <p className="text-xs text-muted">Your files stay in your Drive, but the app can&apos;t open them until you connect the same Google account again.</p>}
      </div>
    </MacCard>
  );
}
