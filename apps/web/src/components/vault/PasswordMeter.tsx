"use client";

import { useEffect, useState } from "react";
import { scorePassword, type Strength } from "@/lib/vault/risk";
import { vaultApi } from "./api";
import s from "./vault.module.css";

const COLORS = ["var(--pv-orange)", "var(--pv-orange)", "var(--pv-amber)", "var(--pv-green)", "var(--pv-green)"];

// Password input + 4-bar strength meter + bw generate suggestions. The meter scores in the browser at once, then
// the server re-scores with the reuse check (other accounts and every password history).
export function PasswordField({ value, onChange, itemId, label = "Password" }: { value: string; onChange: (v: string) => void; itemId?: string; label?: string }) {
  const [server, setServer] = useState<(Strength & { reused: boolean; for: string }) | null>(null);
  const [suggestions, setSuggestions] = useState<{ password: string; kind: string }[]>([]);
  const [loading, setLoading] = useState(false);

  const more = () => {
    setLoading(true);
    vaultApi<{ suggestions: { password: string; kind: string }[] }>("/generate").then((d) => setSuggestions(d.suggestions)).catch(() => undefined).finally(() => setLoading(false));
  };
  useEffect(more, []);
  useEffect(() => {
    if (!value) return;
    const t = window.setTimeout(() => {
      vaultApi<Strength & { reused: boolean }>("/password-strength", { body: { password: value, itemId } }).then((d) => setServer({ ...d, for: value })).catch(() => undefined);
    }, 350);
    return () => window.clearTimeout(t);
  }, [value, itemId]);

  const m = server?.for === value ? server : scorePassword(value);
  const color = value ? COLORS[m.score] : "var(--pv-muted)";
  return (
    <div className="flex flex-col gap-2">
      <label className={s.field}>{label}
        <input className={`${s.input} ${s.mono}`} type="text" value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck={false} />
      </label>
      <div className="grid grid-cols-4 gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => <div key={i} className={s.bar} style={value && i < Math.max(1, m.score) ? { background: color } : undefined} />)}
      </div>
      <div className="flex justify-between text-[13px] font-semibold" style={{ color }} aria-live="polite">
        <span>{value ? m.label : "Enter a password"}</span><span>{value ? `${m.risk} risk` : ""}</span>
      </div>
      {value && m.tips.map((tip) => <div key={tip} className={`text-[13px] ${s.body}`}>· {tip}</div>)}
      <div className="mt-1 flex items-center justify-between">
        <span className={s.body}>Suggested passwords</span>
        <button type="button" className={`${s.link} text-[13px]`} onClick={more} disabled={loading}>More suggestions</button>
      </div>
      {suggestions.map((sg) => (
        <button type="button" key={sg.password} className={s.suggestion} onClick={() => onChange(sg.password)}>
          <span className={`${s.mono} text-sm [overflow-wrap:anywhere]`}>{sg.password}</span>
          <span className="shrink-0 text-xs font-semibold" style={{ color: "var(--pv-blue)" }}>Use</span>
        </button>
      ))}
    </div>
  );
}

export const isHighRisk = (pw: string) => scorePassword(pw).risk === "High";
