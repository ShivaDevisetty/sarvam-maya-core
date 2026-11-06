"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, Badge, Card, primary, secondary } from "./ui";

type Status = { configured: boolean; connected: boolean; email: string | null; driveFiles: number; localFiles: number; untracked: number | null; needsDrive: boolean };

// Where the admin's own files are stored: the app's folder in the admin's Google Drive (needed on Vercel, which keeps
// no files), or a folder on this machine while developing. Members connect their own Drive on /account (ADR 0011).
// Connecting goes through Google's consent page and back.
export function GoogleDrive() {
  const params = useSearchParams();
  const [s, setS] = useState<Status | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Status>("/drive").then(setS, (e) => setError(e.message)); }, []);
  const result = params.get("drive");

  return (
    <Card title="Google Drive" description="Your files are kept in a sarvam-maya-core folder in your own Google Drive. Net Worth documents get their own subfolder. Members connect their own Drive on their Account page."
      action={s?.configured && <a className={s.connected ? secondary : primary} href="/api/storage/drive/connect">{s.connected ? "Reconnect" : "Connect Google Drive"}</a>}>
      {result === "connected" && <p role="status" className="mb-3 rounded-card bg-success/10 px-3 py-2 text-sm text-success">Google Drive is connected.</p>}
      {result === "cancelled" && <p role="status" className="mb-3 rounded-card bg-surface-muted px-3 py-2 text-sm text-muted">Nothing changed: Google sign-in was cancelled.</p>}
      {result === "error" && <p role="alert" className="mb-3 rounded-card bg-danger/10 px-3 py-2 text-sm text-danger">{params.get("reason") ?? "Couldn't connect."}</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
      {!s && !error && <p className="text-sm text-muted">Checking…</p>}
      {s && (
        <div className="flex flex-col gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            {s.connected ? <Badge tone="ok">Connected</Badge> : <Badge tone={s.needsDrive ? "critical" : "muted"}>Not connected</Badge>}
            {s.email && <span>{s.email}</span>}
          </div>
          <p className="text-muted">
            {s.driveFiles} {s.driveFiles === 1 ? "file" : "files"} in Drive{s.localFiles ? ` · ${s.localFiles} on this machine's storage folder` : ""}.
            {!s.connected && (s.needsDrive ? " Uploads are off until Drive is connected." : " Until then, uploads are saved on this machine (development).")}
          </p>
          {!!s.untracked && (
            <p className="text-xs text-muted">
              {s.untracked} {s.untracked === 1 ? "file" : "files"} in the app&apos;s Drive folder {s.untracked === 1 ? "isn't" : "aren't"} in Files: most likely uploads that never finished. Nothing has been deleted.
            </p>
          )}
          {!s.configured && <p className="text-xs text-muted">To connect, set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (see docs/deploy.md).</p>}
        </div>
      )}
    </Card>
  );
}
