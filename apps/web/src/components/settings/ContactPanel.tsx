"use client";

import { useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { APP_VERSION, BUILD_ID } from "@/lib/pwa";

// What the message is. The kind goes in front of the subject, so the Support inbox shows it; a bug also carries the
// version, which the person would otherwise be asked for.
const KINDS = [
  { id: "message", label: "Message", prefix: "", placeholder: "Message…" },
  { id: "bug", label: "Report a bug", prefix: "Bug: ", placeholder: "What you did, what you expected, and what happened instead…" },
  { id: "idea", label: "Suggest a feature", prefix: "Idea: ", placeholder: "What you'd like to do, and why it would help…" },
] as const;
const PRIORITY = [["LOW", "Low"], ["NORMAL", "Normal"], ["HIGH", "Urgent"]] as const;

// Settings › About › Contact us: a message that becomes a support ticket (POST /api/support, the app's existing
// Support), so the admin sees it in the Support inbox and answers in its thread. The paper plane floats and takes off
// when the message goes (theme/sarvix.css .sx-plane); reduced motion keeps it still.
export function ContactPanel({ name, email }: { name: string; email: string }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>(KINDS[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<(typeof PRIORITY)[number][0]>("NORMAL");
  const [sending, setSending] = useState(false);
  const [flying, setFlying] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!subject.trim() || !message.trim()) { setStatus({ ok: false, text: !subject.trim() ? "Add a subject." : "Write a message." }); return; }
    setSending(true);
    setStatus(null);
    const res = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject: `${kind.prefix}${subject.trim()}`, priority, content: kind.id === "bug" ? `${message.trim()}\n\nVersion ${APP_VERSION}, release ${BUILD_ID}` : message.trim() }) }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { error?: string } | null;
    setSending(false);
    if (!res?.ok) { setStatus({ ok: false, text: body?.error ?? "The message didn't send. Try again." }); return; }
    setFlying(true);
    window.setTimeout(() => setFlying(false), 1200);
    setSubject("");
    setMessage("");
    setStatus({ ok: true, text: "Sent. It's in Support, where the reply will come." });
  };

  const field = "flex h-12 items-center gap-3 rounded-2xl border-2 border-transparent bg-surface-muted px-4 text-muted focus-within:border-accent";
  return (
    <div className="grid items-center gap-6 pb-6 lg:grid-cols-[1.2fr_1fr]">
      <div aria-hidden="true" className="relative h-52 sm:h-72 lg:h-96">
        <span className="sx-bubble absolute start-[47%] top-[6%] h-20 w-20 rounded-full bg-container" />
        <span className="sx-bubble absolute start-[27%] top-[30%] h-9 w-9 rounded-full bg-container" />
        <span className="sx-bubble absolute bottom-0 start-[10%] h-40 w-40 rounded-full bg-container opacity-80" />
        <span className="sx-bubble absolute bottom-[14%] end-[4%] h-6 w-6 rounded-full bg-container" />
        <svg viewBox="0 0 350 275" fill="none" className={`absolute start-[4%] top-[18%] h-[66%] w-[88%] overflow-visible ${flying ? "sx-plane-fly" : "sx-plane"}`}>
          <g stroke="var(--fg)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M52 189 L73 167" /><path d="M77 217 L96 196" /><path d="M103 189 L123 169" />
            <path d="M66 108 L263 18 L210 215 L151 149 L135 151 L66 108Z" fill="var(--accent-2)" />
            <path d="M263 18 L151 149 L210 215" fill="var(--accent)" />
            <path d="M151 149 L163 199 L179 177" fill="var(--accent)" />
          </g>
          <circle cx="223" cy="126" r="3.6" fill="var(--fg)" />
        </svg>
      </div>

      <form onSubmit={send} className="grid w-full max-w-sm gap-3.5 justify-self-center lg:justify-self-end" noValidate>
        <h3 className="mb-1 text-center text-2xl font-semibold">Contact us</h3>
        <p className="text-center text-xs text-muted">Sending as <span className="font-semibold text-fg">{name || "you"}</span>{email && <> · <span className="[overflow-wrap:anywhere]">{email}</span></>}</p>
        <div role="group" aria-label="What it's about" className="flex flex-wrap justify-center gap-1.5">
          {KINDS.map((option) => (
            <button key={option.id} type="button" aria-pressed={kind.id === option.id} onClick={() => setKind(option)}
              className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-medium ${kind.id === option.id ? "border-transparent bg-[var(--btn-bg)] text-[var(--btn-fg)]" : "border-line text-fg"}`}>{option.label}</button>
          ))}
        </div>
        <label className={field}>
          <AppIcon name="edit" size={18} className="shrink-0" />
          <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={110} placeholder="Subject" aria-label="Subject" className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-muted" />
        </label>
        <label className="block rounded-2xl border-2 border-transparent bg-surface-muted px-4 py-3 focus-within:border-accent">
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1900} rows={5} placeholder={kind.placeholder} aria-label="Message" className="w-full resize-none bg-transparent text-sm text-fg outline-none placeholder:text-muted" />
        </label>
        <div role="group" aria-label="How urgent" className="flex flex-wrap gap-1.5">
          {PRIORITY.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={priority === value} onClick={() => setPriority(value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium ${priority === value ? "border-transparent bg-[var(--btn-bg)] text-[var(--btn-fg)]" : "border-line text-fg"}`}>{label}</button>
          ))}
        </div>
        <button type="submit" disabled={sending} className="sx-press mt-1 flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--btn-bg)] text-sm font-semibold text-[var(--btn-fg)] disabled:opacity-60">
          {sending ? "Sending…" : "Send"} <AppIcon name="arrow-right" size={18} />
        </button>
        <p role="status" aria-live="polite" className={`min-h-5 text-xs ${status?.ok ? "text-income" : "text-danger"}`}>{status?.text}</p>
      </form>
    </div>
  );
}
