"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import clsx from "clsx";
import { AppIcon } from "@/components/icons/AppIcon";
import { dateLocale } from "@/lib/displayState";
import { useDesktop } from "@/lib/useDesktop";

type Status = { connected: boolean; last: { at: string; size: number } | null };
type TipProps = Partial<Record<"onMouseEnter" | "onMouseLeave" | "onFocus" | "onBlur", (event: never) => void>>;

// Back up to Drive, the rail's last card (admins only; the route refuses anyone else): Export everything's zip, without
// files, saved to this account's own Google Drive by /api/storage/backup. Shows when the last one was made; without a
// Drive connection it leads to Settings › Data & Storage. Laptops only, like the rail.
export function DriveBackup({ wide, tip }: { wide: boolean; tip: (label: string) => TipProps }) {
  const desktop = useDesktop();
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!desktop) return;
    let live = true;
    fetch("/api/storage/backup", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: Status | null) => { if (live) setStatus(body); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [desktop]);

  const run = async () => {
    if (status && !status.connected) { router.push("/settings?section=data"); return; }
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/storage/backup", { method: "POST" }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as (Status & { error?: string }) | null;
    if (res?.ok && body) setStatus(body);
    else setMessage(body?.error ?? "The backup didn't finish. Try again.");
    setBusy(false);
  };

  const when = status?.last ? new Date(status.last.at).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" }) : null;
  const size = status?.last ? `${(status.last.size / 1_048_576).toFixed(1)} MB` : "";
  const line = message || (busy ? "Backing up…" : !status ? "" : !status.connected ? "Connect Google Drive first" : when ? `Last backup ${when} · ${size}` : "No backup yet");
  const label = status && !status.connected ? "Connect Drive" : "Back up to Drive";

  return (
    <div className={clsx("mt-2", wide && "rounded-card bg-[var(--btn-bg)] p-1.5 text-[var(--btn-fg)]")}>
      <button type="button" data-nav-item onClick={run} disabled={busy} aria-describedby="sx-backup-status" {...tip(line ? `${label} · ${line}` : label)}
        className={clsx("sx-press relative flex h-[42px] w-full items-center gap-3 rounded-full px-1.5 text-sm font-semibold disabled:cursor-wait", !wide && "text-sb hover:bg-sb-hover")}>
        <span className={clsx("relative grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full", wide ? "bg-[var(--btn-fg)] text-[var(--btn-bg)]" : "bg-[var(--btn-bg)] text-[var(--btn-fg)]")}>
          <AppIcon name="upload" size={16} className={busy ? "animate-pulse" : ""} />
          {status?.last && !message && <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--btn-bg)] bg-income" />}
        </span>
        {wide ? (
          <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, delay: 0.06, ease: [0.23, 1, 0.32, 1] }} className="min-w-0 truncate whitespace-nowrap">{label}</motion.span>
        ) : <span className="sr-only">{label}</span>}
        {wide && <AppIcon name="arrow-right" size={16} className="ml-auto mr-1.5 shrink-0" />}
      </button>
      <p id="sx-backup-status" role="status" title={line} className={wide ? clsx("pb-1 pl-12 pr-2 text-[11px] opacity-75", message ? "line-clamp-3" : "truncate") : "sr-only"}>{line}</p>
    </div>
  );
}
