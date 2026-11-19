"use client";

import { useEffect, useRef, useState } from "react";
import type { FileKind } from "@/lib/fileKinds";
import { FolderIcon } from "./FolderIcon";
import { PhotoIcon } from "./PhotoIcon";
import { VideoIcon } from "./VideoIcon";
import { ZipIcon } from "./ZipIcon";

// Upload popup in the user's "data packets" design (styles .up-* in globals.css): thumbnail → upload arrow →
// moving packets → cloud, a progress bar that follows the real upload, then "<Type> transferred successfully".
export type UploadJob = { id: number; kind: FileKind; names: string[]; preview?: string; progress: number; state: "uploading" | "done" | "error"; message?: string; skipped: string[] };

const WORD: Record<FileKind, [string, string]> = { PHOTO: ["Photo", "photos"], VIDEO: ["Video", "videos"], DOCUMENT: ["Document", "documents"], ZIP: ["ZIP archive", "ZIP archives"] };
export const transferred = (kind: FileKind, count: number) => (count === 1 ? `${WORD[kind][0]} transferred successfully` : `${count} ${WORD[kind][1]} transferred successfully`);
const MIN_MS = 1200; // tiny files still show the animation

export function UploadProgress({ job, onClose }: { job: UploadJob | null; onClose: () => void }) {
  const [shown, setShown] = useState(0);
  const start = useRef(0);
  const [thumbFailed, setThumbFailed] = useState(false);

  // Each new upload restarts the bar and the clock.
  useEffect(() => { start.current = performance.now(); setShown(0); setThumbFailed(false); }, [job?.id]);

  // The bar never runs ahead of the real upload, and takes at least MIN_MS to fill.
  useEffect(() => {
    if (!job) return;
    let raf = 0;
    const tick = (now: number) => {
      const real = job.state === "done" ? 1 : job.progress;
      const value = Math.min(real, (now - start.current) / MIN_MS);
      setShown(value);
      if (value < real || job.state === "uploading") raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [job]);

  useEffect(() => {
    if (!job) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && job.state !== "uploading") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [job, onClose]);

  if (!job) return null;
  const finished = job.state === "done" && shown >= 1;
  const failed = job.state === "error";
  const pct = Math.round((failed ? job.progress : shown) * 100);
  const icon = job.kind === "PHOTO" ? <PhotoIcon iconOnly size="xs" /> : job.kind === "VIDEO" ? <VideoIcon iconOnly size="xs" /> : job.kind === "ZIP" ? <ZipIcon iconOnly size="xs" /> : <FolderIcon iconOnly size="xs" />;

  return (
    <div className="up-overlay" onClick={(event) => { if (event.target === event.currentTarget && job.state !== "uploading") onClose(); }}>
      <div className="up-card liquid-glass" role="dialog" aria-modal="true" aria-labelledby="up-title">
        {job.state !== "uploading" && <button type="button" className="up-close" onClick={onClose} aria-label="Close">×</button>}
        <h3 id="up-title">{failed ? "Upload failed" : finished ? "Done" : "Uploading…"}</h3>
        <div className={`up-stage ${finished ? "ok" : ""} ${failed ? "bad" : ""}`}>
          <div className="up-row">
            {job.preview && !thumbFailed ? <img src={job.preview} alt="" width={38} height={38} decoding="async" onError={() => setThumbFailed(true)} /> : <span className="up-thumb">{icon}</span>}
            <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className="up-arrow" aria-hidden><path d="M10 40v12h44V40" /><path d="M32 42V14M20 26l12-12 12 12" /></svg>
            <div className="up-track" aria-hidden><i /><i /><i /><i /></div>
            <svg viewBox="0 0 64 48" className="up-cloud" aria-hidden><path d="M16 44a12 12 0 0 1-1-24 16 16 0 0 1 31-3 14 14 0 0 1 3 27z" /><path className="up-cloud-arrow" d="M32 38V20M24 27l8-8 8 8" strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <div className="up-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><b style={{ width: `${pct}%` }} /></div>
          <div className="up-meta"><span>{job.names.length === 1 ? job.names[0] : `${job.names.length} files`}</span><span>{pct}%</span></div>
        </div>
        <div className={`up-done ${finished || failed ? "show" : ""} ${failed ? "bad" : ""}`} role="status">
          {failed ? job.message : transferred(job.kind, job.names.length)}
        </div>
        {job.skipped.length > 0 && (finished || failed) && <p className="up-skipped">Not added: {job.skipped.join(" ")}</p>}
      </div>
    </div>
  );
}
