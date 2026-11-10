"use client";

import { useEffect, useState } from "react";
import { Locked, moveToBrowserKey, type MoveResult } from "./api";
import s from "./vault.module.css";

const entries = (n: number) => `${n} ${n === 1 ? "entry" : "entries"}`;

// Vault release 2a (ADR 0014): shown while entries are still sealed with the server's key. Export a backup, enter the
// master password, and the browser moves them to its own key, then checks each one opens.
export function MoveCard({ onExport, onMoved, onLocked }: { onExport: () => void; onMoved: () => void; onLocked: () => void }) {
  const [remaining, setRemaining] = useState(0);
  const [exported, setExported] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<MoveResult | null>(null);

  const refresh = () =>
    fetch("/api/vault/move", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { remaining: number; keyReady: boolean } | null) => setRemaining(d?.keyReady ? d.remaining : 0))
      .catch(() => setRemaining(0));
  useEffect(() => {
    refresh();
  }, []);

  if (!remaining && !result) return null;

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    setProgress(0);
    try {
      setResult(await moveToBrowserKey(password, setProgress));
      setPassword("");
    } catch (err) {
      if (err instanceof Locked) return onLocked();
      // A batch is stored whole or not at all, so whatever got through is safe; running it again picks up the rest.
      setError(`The move stopped${err instanceof Error && err.message ? ` (${err.message})` : ""}. Entries already moved are safe; run it again for the rest.`);
    } finally {
      setBusy(false);
      onMoved();
      refresh();
    }
  };

  return (
    <section className={`${s.box} flex flex-col gap-4 p-4 sm:p-5`} aria-labelledby="vault-move-title">
      <div>
        <h2 id="vault-move-title" className="text-base font-bold text-fg">
          {remaining ? `Move ${entries(remaining)} to your browser's key` : "Move finished"}
        </h2>
        {remaining > 0 && (
          <p className="mt-1 text-sm text-muted">
            {remaining === 1 ? "This entry is" : "These entries are"} still encrypted with the server&apos;s key, so the
            server could open {remaining === 1 ? "it" : "them"}. After the move, only your master password opens
            {remaining === 1 ? " it" : " them"}. Export a backup first.
          </p>
        )}
      </div>

      {result && (
        <div role="status" className="flex flex-col gap-1 text-sm text-fg">
          <span>
            Moved {entries(result.moved)}
            {result.failed.length === 0 && result.moved > 0 ? ", and each one opens to the same secret." : "."}
          </span>
          {result.skipped > 0 && <span className="text-muted">{entries(result.skipped)} changed during the move; run it again for those.</span>}
          {result.unreadable > 0 && <span className="text-muted">{entries(result.unreadable)} couldn&apos;t be opened with the server&apos;s key and were left as they were.</span>}
          {result.failed.length > 0 && (
            <span className="font-semibold text-danger [overflow-wrap:anywhere]">
              {entries(result.failed.length)} didn&apos;t check out: {result.failed.join(", ")}. Restore them from your export.
            </span>
          )}
        </div>
      )}

      {remaining > 0 && (
        <form onSubmit={start} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={s.btnOutline} onClick={onExport} disabled={busy}>
              Export a backup
            </button>
            <label className={`${s.check} grow`}>
              <input type="checkbox" checked={exported} onChange={(e) => setExported(e.target.checked)} disabled={busy} className="h-4 w-4 shrink-0 accent-accent" />
              <span className="text-sm font-medium text-fg">I&apos;ve exported a backup and kept it safe</span>
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className={`${s.field} min-w-0 grow basis-56`}>
              Master password
              <input
                type="password"
                autoComplete="current-password"
                className={`${s.input} ${error ? s.inputError : ""}`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
              />
            </label>
            <button type="submit" className={`${s.btn} tabular-nums`} disabled={!exported || !password || busy}>
              {busy ? `Moving… ${progress} of ${remaining}` : `Move ${entries(remaining)}`}
            </button>
          </div>
          {error && <div role="alert" className="text-xs font-semibold text-danger">{error}</div>}
        </form>
      )}
    </section>
  );
}
