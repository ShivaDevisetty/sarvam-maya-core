"use client";

import { useState, useEffect, useCallback } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { Segmented } from "@/components/ui/Segmented";
import {
  generatePassword,
  generatePassphrase,
  type PasswordResult,
  type PasswordGeneratorOptions,
  type PassphraseGeneratorOptions,
} from "@/lib/vaultUtils";
import s from "./vault.module.css";

export interface PasswordGeneratorModalProps {
  onClose: () => void;
  onSelect: (password: string) => void;
  initialMode?: "password" | "passphrase";
}

export function PasswordGeneratorModal({
  onClose,
  onSelect,
  initialMode = "password",
}: PasswordGeneratorModalProps) {
  const [mode, setMode] = useState<"password" | "passphrase">(initialMode);

  // Password options
  const [pwOptions, setPwOptions] = useState<PasswordGeneratorOptions>({
    length: 20,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    avoidAmbiguous: false,
  });

  // Passphrase options
  const [phraseOptions, setPhraseOptions] = useState<PassphraseGeneratorOptions>({
    wordCount: 4,
    separator: "-",
    capitalize: true,
    includeNumber: true,
  });

  const [current, setCurrent] = useState<PasswordResult>({
    value: "",
    entropy: 0,
    strength: "Weak",
  });
  const [copied, setCopied] = useState(false);

  const regenerate = useCallback(() => {
    if (mode === "password") {
      setCurrent(generatePassword(pwOptions));
    } else {
      setCurrent(generatePassphrase(phraseOptions));
    }
  }, [mode, pwOptions, phraseOptions]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copyToClipboard = async () => {
    if (!current.value) return;
    try {
      await navigator.clipboard.writeText(current.value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API is restricted
    }
  };

  const getStrengthBadgeClass = () => {
    switch (current.strength) {
      case "Very Strong":
      case "Strong":
        return "bg-income/15 text-income";
      case "Moderate":
        return "bg-accent/15 text-accent";
      case "Weak":
      default:
        return "bg-expense/15 text-expense";
    }
  };

  return (
    <div
      className={s.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="generator-title"
        className={`${s.dialog} max-w-[540px]`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="generator-title" className="text-xl font-bold tracking-tight text-fg">
              Password Generator
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Hardware-backed cryptographic generation inside your browser
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-fg"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="pt-1">
          <Segmented<"password" | "passphrase">
            label="Generator Mode"
            value={mode}
            onChange={(m) => setMode(m)}
            options={[
              { value: "password", label: "Random Password" },
              { value: "passphrase", label: "Multi-Word Passphrase" },
            ]}
          />
        </div>

        {/* Live Generated Display Box */}
        <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted p-4">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`${s.mono} select-all text-base font-semibold tracking-wide text-fg [overflow-wrap:anywhere]`}
            >
              {current.value}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={regenerate}
                className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-fg"
                title="Generate new"
                aria-label="Regenerate"
              >
                <AppIcon name="refresh" size={16} />
              </button>
              <button
                type="button"
                onClick={copyToClipboard}
                className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-fg"
                title="Copy to clipboard"
                aria-label="Copy to clipboard"
              >
                <AppIcon name={copied ? "check" : "copy"} size={16} />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs">
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 font-semibold ${getStrengthBadgeClass()}`}>
                {current.strength}
              </span>
              <span className="text-muted">{current.entropy} bits entropy</span>
            </div>
            {copied && <span className="font-semibold text-income">Copied to clipboard</span>}
          </div>
        </div>

        {/* Configuration Controls */}
        {mode === "password" ? (
          <div className="flex flex-col gap-4 py-1">
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs font-semibold text-muted">
                <span>Length</span>
                <span className="text-fg font-mono">{pwOptions.length} characters</span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={pwOptions.length}
                onChange={(e) => setPwOptions((prev) => ({ ...prev, length: Number(e.target.value) }))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-muted accent-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className={s.check}>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={pwOptions.uppercase}
                  onChange={(e) => setPwOptions((prev) => ({ ...prev, uppercase: e.target.checked }))}
                />
                <span className="font-medium text-fg">Uppercase (A-Z)</span>
              </label>

              <label className={s.check}>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={pwOptions.lowercase}
                  onChange={(e) => setPwOptions((prev) => ({ ...prev, lowercase: e.target.checked }))}
                />
                <span className="font-medium text-fg">Lowercase (a-z)</span>
              </label>

              <label className={s.check}>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={pwOptions.numbers}
                  onChange={(e) => setPwOptions((prev) => ({ ...prev, numbers: e.target.checked }))}
                />
                <span className="font-medium text-fg">Numbers (0-9)</span>
              </label>

              <label className={s.check}>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={pwOptions.symbols}
                  onChange={(e) => setPwOptions((prev) => ({ ...prev, symbols: e.target.checked }))}
                />
                <span className="font-medium text-fg">Symbols (!@#$%)</span>
              </label>

              <label className={`${s.check} col-span-2`}>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={pwOptions.avoidAmbiguous}
                  onChange={(e) => setPwOptions((prev) => ({ ...prev, avoidAmbiguous: e.target.checked }))}
                />
                <span className="font-medium text-fg">Avoid ambiguous characters (I, l, 1, O, 0)</span>
              </label>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-1">
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs font-semibold text-muted">
                <span>Word Count</span>
                <span className="text-fg font-mono">{phraseOptions.wordCount} words</span>
              </div>
              <input
                type="range"
                min={3}
                max={8}
                value={phraseOptions.wordCount}
                onChange={(e) => setPhraseOptions((prev) => ({ ...prev, wordCount: Number(e.target.value) }))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-muted accent-accent"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-muted">Word Separator</label>
              <div className="flex gap-2">
                {[
                  { sep: "-", label: "Hyphen (-)" },
                  { sep: ".", label: "Period (.)" },
                  { sep: "_", label: "Underscore (_)" },
                  { sep: " ", label: "Space ( )" },
                ].map(({ sep, label }) => (
                  <button
                    key={sep}
                    type="button"
                    onClick={() => setPhraseOptions((prev) => ({ ...prev, separator: sep }))}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                      phraseOptions.separator === sep
                        ? "bg-container text-on-container"
                        : "bg-surface-muted text-muted hover:text-fg"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className={s.check}>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={phraseOptions.capitalize}
                  onChange={(e) => setPhraseOptions((prev) => ({ ...prev, capitalize: e.target.checked }))}
                />
                <span className="font-medium text-fg">Capitalize Words</span>
              </label>

              <label className={s.check}>
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={phraseOptions.includeNumber}
                  onChange={(e) => setPhraseOptions((prev) => ({ ...prev, includeNumber: e.target.checked }))}
                />
                <span className="font-medium text-fg">Append Number</span>
              </label>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className={s.btnOutline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={s.btn}
            onClick={() => {
              if (current.value) {
                onSelect(current.value);
                onClose();
              }
            }}
          >
            <AppIcon name="key" size={16} />
            <span>Use Password</span>
          </button>
        </div>
      </div>
    </div>
  );
}

