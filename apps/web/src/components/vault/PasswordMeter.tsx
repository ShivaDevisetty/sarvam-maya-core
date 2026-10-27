"use client";

import { useEffect, useState } from "react";
import { scorePassword, type Strength } from "@/lib/vault/risk";
import { checkPasswordBreach, type BreachAuditResult } from "@/lib/vaultUtils";
import { AppIcon } from "@/components/icons/AppIcon";
import { PasswordGeneratorModal } from "./PasswordGeneratorModal";
import { vaultApi } from "./api";
import s from "./vault.module.css";

const COLORS = ["var(--pv-orange)", "var(--pv-orange)", "var(--pv-amber)", "var(--pv-green)", "var(--pv-green)"];

// Password input + 4-bar strength meter + native cryptographic generator modal.
// The meter scores in the browser immediately, then re-scores with reuse checks when available.
export function PasswordField({
  value,
  onChange,
  itemId,
  label = "Password",
}: {
  value: string;
  onChange: (v: string) => void;
  itemId?: string;
  label?: string;
}) {
  const [server, setServer] = useState<(Strength & { reused: boolean; for: string }) | null>(null);
  const [breach, setBreach] = useState<BreachAuditResult | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [suggestions, setSuggestions] = useState<{ password: string; kind: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);

  const more = () => {
    setLoading(true);
    vaultApi<{ suggestions: { password: string; kind: string }[] }>("/generate")
      .then((d) => setSuggestions(d.suggestions))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(more, []);

  useEffect(() => {
    if (!value) {
      setBreach(null);
      return;
    }
    const t = window.setTimeout(() => {
      vaultApi<Strength & { reused: boolean }>("/password-strength", { body: { password: value, itemId } })
        .then((d) => setServer({ ...d, for: value }))
        .catch(() => undefined);

      if (value.length >= 4) {
        setAuditing(true);
        checkPasswordBreach(value)
          .then((res) => setBreach(res))
          .catch(() => setBreach(null))
          .finally(() => setAuditing(false));
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [value, itemId]);

  const m = server?.for === value ? server : scorePassword(value);
  const color = value ? COLORS[m.score] : "var(--pv-muted)";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-muted">{label}</label>
        <button
          type="button"
          onClick={() => setShowGenerator(true)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
          title="Open password & passphrase generator"
        >
          <AppIcon name="key" size={13} />
          <span>Generate Password</span>
        </button>
      </div>

      <input
        className={`${s.input} ${s.mono}`}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        placeholder="Enter or generate password"
      />

      <div className="grid grid-cols-4 gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={s.bar}
            style={value && i < Math.max(1, m.score) ? { background: color } : undefined}
          />
        ))}
      </div>

      <div className="flex justify-between text-[13px] font-semibold" style={{ color }} aria-live="polite">
        <span>{value ? m.label : "Enter a password"}</span>
        <span>{value ? `${m.risk} risk` : ""}</span>
      </div>

      {value && breach && (
        <div className="mt-1">
          {breach.breached ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-expense/10 px-2.5 py-1 text-xs font-semibold text-expense">
              <AppIcon name="alert" size={13} />
              <span>Breach detected: Found in {breach.count.toLocaleString()} public breaches (k-anonymity HIBP audit)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-income/10 px-2.5 py-1 text-xs font-semibold text-income">
              <AppIcon name="check" size={13} />
              <span>Breach audit passed: Zero known leaks (k-anonymity verified)</span>
            </span>
          )}
        </div>
      )}

      {value && auditing && !breach && (
        <span className="text-xs text-muted animate-pulse">Auditing password breach status…</span>
      )}

      {value && m.tips.map((tip) => (
        <div key={tip} className={`text-[13px] ${s.body}`}>
          · {tip}
        </div>
      ))}

      <div className="mt-1 flex items-center justify-between">
        <span className={s.body}>Suggested passwords</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={`${s.link} text-[13px]`}
            onClick={() => setShowGenerator(true)}
          >
            Customize…
          </button>
          <span className="text-muted">·</span>
          <button type="button" className={`${s.link} text-[13px]`} onClick={more} disabled={loading}>
            More
          </button>
        </div>
      </div>

      {suggestions.map((sg) => (
        <button
          type="button"
          key={sg.password}
          className={s.suggestion}
          onClick={() => onChange(sg.password)}
        >
          <span className={`${s.mono} text-sm [overflow-wrap:anywhere]`}>{sg.password}</span>
          <span className="shrink-0 text-xs font-semibold text-accent">Use</span>
        </button>
      ))}

      {showGenerator && (
        <PasswordGeneratorModal
          onClose={() => setShowGenerator(false)}
          onSelect={(pw) => {
            onChange(pw);
            setShowGenerator(false);
          }}
        />
      )}
    </div>
  );
}

export const isHighRisk = (pw: string) => scorePassword(pw).risk === "High";
