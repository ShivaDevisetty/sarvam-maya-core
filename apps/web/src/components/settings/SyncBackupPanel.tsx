"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/storage/ui";
import { ExportImport } from "@/components/storage/ExportImport";
import { dateLocale } from "@/lib/displayState";

type Status = { connected: boolean; last: { at: string; size: number } | null; error?: string };

// Settings › Sync & Backup: the backups and sync the app already has, each with its real status. Back up to Drive is the
// same /api/storage/backup the rail's button uses (Export everything's zip, without files, into this account's own
// Drive); Export & import is the full archive; the Calendar feed is in Modules › Calendar. Nothing here says a backup
// happened unless the server says so.
export function SyncBackupPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/storage/backup", { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, body: (await r.json().catch(() => null)) as Status | null }))
      .then(({ ok, body }) => { if (!live) return; if (body) setStatus(body); if (!ok) setFailed(true); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  const run = async () => {
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/storage/backup", { method: "POST" }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as Status | null;
    if (res?.ok && body) { setStatus(body); setMessage("Backed up to your Google Drive."); }
    else setMessage(body?.error ?? "The backup didn't finish. Try again.");
    setBusy(false);
  };

  const last = status?.last;
  const when = last ? new Date(last.at).toLocaleString(dateLocale(), { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : null;
  const line = !status && !failed ? "Checking…"
    : !status ? "Couldn't check the backup status. Try again later."
    : !status.connected ? "Google Drive isn't connected, so there's nowhere to back up to yet."
    : status.error ? status.error
    : when ? `Last backup ${when} · ${(last!.size / 1_048_576).toFixed(1)} MB`
    : "No backup yet.";

  return (
    <div className="space-y-2">
      <Card title="Back up to Google Drive" description="Everything except your files (they're already in Drive), as one zip in your own Drive.">
        <p role="status" className="text-sm">{line}</p>
        {message && <p className="mt-1 text-sm text-muted">{message}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {status?.connected ? (
            <button type="button" onClick={run} disabled={busy} className="hit-44 h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent disabled:opacity-60">
              {busy ? "Backing up…" : "Back up now"}
            </button>
          ) : status ? (
            <Link href="/settings?section=data" className="hit-44 inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">Connect Google Drive</Link>
          ) : null}
        </div>
      </Card>
      <ExportImport />
      <Card title="Calendar sync" description="A private feed of your calendar for Google Calendar and iPhones.">
        <Link href="/settings?section=modules&module=calendar" className="text-sm font-semibold text-accent">Set it up in Modules › Calendar</Link>
      </Card>
    </div>
  );
}
