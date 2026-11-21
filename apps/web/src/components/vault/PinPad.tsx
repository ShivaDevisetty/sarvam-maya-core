"use client";

import { useEffect, useRef, useState } from "react";
import { PIN_LENGTH } from "@/lib/vault/crypto";

// Four boxes for the vault PIN (ADR 0025): digits only, typing moves to the next box, Backspace and the arrows move
// back, a pasted PIN fills them all, and the last digit sends it. `shake` (a counter) shakes the boxes after a wrong PIN
// and clears them.
export function PinPad({ label, onComplete, disabled = false, shake = 0, autoFocus = true }: {
  label: string; onComplete: (pin: string) => void; disabled?: boolean; shake?: number; autoFocus?: boolean;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(PIN_LENGTH).fill(""));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const [shaking, setShaking] = useState(false);
  const shook = useRef(shake); // only a change after mount shakes

  useEffect(() => { if (autoFocus) boxes.current[0]?.focus(); }, [autoFocus]);
  useEffect(() => {
    if (shake === shook.current) return;
    shook.current = shake;
    setDigits(Array(PIN_LENGTH).fill(""));
    setShaking(true);
    boxes.current[0]?.focus();
    const t = window.setTimeout(() => setShaking(false), 360);
    return () => window.clearTimeout(t);
  }, [shake]);

  const place = (from: number, typed: string) => {
    const clean = typed.replace(/\D/g, "");
    const next = [...digits];
    if (!clean) next[from] = "";
    else clean.slice(0, PIN_LENGTH - from).split("").forEach((d, i) => { next[from + i] = d; });
    setDigits(next);
    const filled = next.findIndex((d) => !d);
    if (clean) boxes.current[filled === -1 ? PIN_LENGTH - 1 : filled]?.focus();
    if (filled === -1 && clean) onComplete(next.join(""));
  };

  return (
    <div role="group" aria-label={label} className={`grid w-full grid-cols-4 gap-3 ${shaking ? "sx-shake" : ""}`}>
      {digits.map((digit, i) => (
        <input key={i} ref={(el) => { boxes.current[i] = el; }} value={digit} disabled={disabled}
          type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={PIN_LENGTH} aria-label={`PIN digit ${i + 1}`}
          onChange={(e) => place(i, e.target.value)}
          onPaste={(e) => { e.preventDefault(); place(i, e.clipboardData.getData("text")); }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digit && i > 0) { e.preventDefault(); const next = [...digits]; next[i - 1] = ""; setDigits(next); boxes.current[i - 1]?.focus(); }
            if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
            if (e.key === "ArrowRight" && i < PIN_LENGTH - 1) boxes.current[i + 1]?.focus();
          }}
          className={`h-16 w-full rounded-2xl border-2 bg-surface text-center text-2xl font-semibold text-fg outline-none transition-[border-color,transform] duration-200 focus:-translate-y-0.5 focus:border-accent disabled:opacity-60 ${digit ? "border-accent/50" : "border-line"}`} />
      ))}
    </div>
  );
}
