"use client";

import { useEffect, useRef, useState } from "react";
import { PIN_LENGTH } from "@/lib/vault/crypto";

// Four boxes for the vault PIN (ADR 0025), in the "vault unlock" sample's style: digits only, typing moves to the next
// box, Backspace and the arrows move back, a pasted PIN fills them all. With submitOnFill the last digit sends it (setting
// a PIN); without, Enter or the page's own button does (unlocking). `onChange` reports what's typed. `shake` (a counter)
// shakes the boxes after a wrong PIN and clears them.
export function PinPad({ label, onComplete, onChange, submitOnFill = true, disabled = false, shake = 0, autoFocus = true }: {
  label: string; onComplete: (pin: string) => void; onChange?: (pin: string) => void; submitOnFill?: boolean; disabled?: boolean; shake?: number; autoFocus?: boolean;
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
    onChange?.("");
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
    onChange?.(next.join(""));
    const filled = next.findIndex((d) => !d);
    if (clean) boxes.current[filled === -1 ? PIN_LENGTH - 1 : filled]?.focus();
    if (filled === -1 && clean && submitOnFill) onComplete(next.join(""));
  };

  return (
    <div role="group" aria-label={label} className={`grid w-full grid-cols-4 gap-3 ${shaking ? "sx-shake" : ""}`}>
      {digits.map((digit, i) => (
        <input key={i} ref={(el) => { boxes.current[i] = el; }} value={digit} disabled={disabled}
          type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={PIN_LENGTH} aria-label={`PIN digit ${i + 1}`}
          onChange={(e) => place(i, e.target.value)}
          onPaste={(e) => { e.preventDefault(); place(i, e.clipboardData.getData("text")); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && digits.every(Boolean)) { e.preventDefault(); onComplete(digits.join("")); }
            if (e.key === "Backspace" && !digit && i > 0) { e.preventDefault(); const next = [...digits]; next[i - 1] = ""; setDigits(next); onChange?.(next.join("")); boxes.current[i - 1]?.focus(); }
            if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
            if (e.key === "ArrowRight" && i < PIN_LENGTH - 1) boxes.current[i + 1]?.focus();
          }}
          className={`h-[70px] w-full rounded-2xl border-2 bg-surface text-center text-3xl font-semibold text-fg shadow-sm outline-none transition-[border-color,box-shadow,transform] duration-200 focus:-translate-y-0.5 focus:border-accent focus:ring-4 focus:ring-accent/15 disabled:opacity-60 sm:h-20 ${digit ? "border-accent/50" : "border-line"}`} />
      ))}
    </div>
  );
}
