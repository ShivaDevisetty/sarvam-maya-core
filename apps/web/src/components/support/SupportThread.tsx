"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { dateLocale, hour12 } from "@/lib/displayState";
import type { ThreadDto } from "@/lib/support";

const POLL_MS = 20_000; // only while a thread is open and its tab is visible

const when = (iso: string) => new Date(iso).toLocaleString(dateLocale(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: hour12() });

// One ticket's messages and the reply box, for the member's drawer and the admin inbox. Yours sit on the right.
export function SupportThread({ ticketId, viewerIsAdmin, onChanged }: { ticketId: string; viewerIsAdmin: boolean; onChanged: () => void }) {
  const [thread, setThread] = useState<ThreadDto | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const seen = useRef(0);

  const load = useCallback(async () => {
    const res = await fetch(`/api/support?ticketId=${encodeURIComponent(ticketId)}`).catch(() => null);
    if (res?.ok) setThread(await res.json());
    else setError("Couldn't load this ticket.");
  }, [ticketId]);

  useEffect(() => {
    setThread(null);
    setError("");
    seen.current = 0;
    load();
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  // New messages: scroll to them and mark the thread as read.
  const count = thread?.messages.length ?? 0;
  useEffect(() => {
    if (!count || count === seen.current) return;
    seen.current = count;
    end.current?.scrollIntoView({ block: "end" });
    fetch("/api/support", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticketId, read: true }) })
      .then(onChanged)
      .catch(() => undefined);
  }, [count, ticketId, onChanged]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError("");
    const res = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticketId, content: reply }) }).catch(() => null);
    setSending(false);
    if (!res?.ok) return setError((await res?.json().catch(() => null))?.error ?? "Your message wasn't sent. Try again.");
    setReply("");
    await load();
    onChanged();
  }

  const mine = viewerIsAdmin ? "ADMIN" : "MEMBER";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3" aria-live="polite">
        {!thread && !error && <p className="p-4 text-center text-sm text-muted">Loading…</p>}
        {thread?.messages.map((message) => {
          const own = message.senderRole === mine;
          return (
            <div key={message.id} className={own ? "flex justify-end" : "flex justify-start"}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${own ? "bg-container text-on-container" : "bg-surface-muted text-fg"}`}>
                <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{message.content}</p>
                <p className="mt-1 text-[11px] opacity-70">{own ? "You" : message.senderRole === "ADMIN" ? "Support" : "Member"} · {when(message.createdAt)}</p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      {error && <p role="alert" className="px-3 pb-1 text-xs font-semibold text-expense">{error}</p>}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-3">
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={2}
          maxLength={2000}
          required
          aria-label="Your reply"
          placeholder="Write a reply…"
          className="min-w-0 flex-1 resize-none rounded-[15px] bg-surface-muted px-3 py-2 text-sm text-fg outline-none"
        />
        <button type="submit" disabled={sending || !reply.trim()} aria-label="Send" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-on-accent disabled:opacity-50">
          <AppIcon name="arrow-up" size={18} />
        </button>
      </form>
    </div>
  );
}
