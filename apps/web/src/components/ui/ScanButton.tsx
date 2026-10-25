"use client";

import { useRef, useState } from "react";
import { ScanLine } from "@/components/icons/lucide";
import { recognize } from "@/lib/ocr";

// "Scan" button: take a photo (phone camera opens directly) or pick an image, read its text in the browser, and
// hand the text to `onText`. Shows progress while reading. Nothing is uploaded.
export function ScanButton({ label = "Scan", onText, className = "" }: { label?: string; onText: (text: string) => void | string; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  async function read(file: File) {
    setMessage("");
    setProgress(0);
    try {
      const text = await recognize(file, setProgress);
      if (text.replace(/\s/g, "").length < 4) setMessage("No readable text found. Try a sharper, well-lit photo, flat and straight on.");
      else setMessage((await onText(text)) || "");
    } catch {
      setMessage("Couldn't read that image. JPG, PNG, WebP or iPhone HEIC photos work.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" disabled={progress !== null} onClick={() => input.current?.click()}
        className={`flex items-center gap-2 rounded-full border border-surface-muted bg-surface px-4 py-2 text-sm font-medium shadow-sm transition hover:text-accent disabled:opacity-80 ${className}`}>
        <ScanLine size={16} className={progress !== null ? "animate-pulse text-accent" : ""} />
        {progress === null ? label : `Reading… ${Math.round(progress * 100)}%`}
      </button>
      <input ref={input} type="file" accept="image/*,.heic,.heif" capture="environment" className="hidden" aria-hidden="true" tabIndex={-1}
        onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) read(file); }} />
      {message && <span role="status" className="max-w-xs text-xs text-gray-500">{message}</span>}
    </span>
  );
}
