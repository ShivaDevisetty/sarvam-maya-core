"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AppIcon } from "@/components/icons/AppIcon";
import { PRIORITIES, type TicketDto } from "@/lib/support";
import { SupportThread } from "./SupportThread";
import { isRtl } from "@/lib/dir";

const fieldClass = "w-full rounded-[15px] bg-surface-muted px-3 py-2 text-sm text-fg outline-none";

// A member's help: a button above the page's add button, opening their tickets in a drawer. It checks for replies when
// the page opens and when the drawer does, so an idle tab doesn't keep Neon awake.
export function SupportDrawer() {
  const [open, setOpen] = useState(false);
  const [tickets, setTickets] = useState<TicketDto[]>([]);
  const [view, setView] = useState<"list" | "new" | string>("list");
  const [subject, setSubject] = useState("");
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>("NORMAL");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/support").catch(() => null);
    if (res?.ok) setTickets((await res.json()).tickets);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const show = (e: Event) => { const id = (e as CustomEvent<string>).detail; setView(typeof id === "string" && id ? id : "list"); setOpen(true); };
    window.addEventListener("support:open", show);
    return () => window.removeEventListener("support:open", show);
  }, []);
  useEffect(() => {
    if (!open) return;
    load();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError("");
    const res = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject, priority, content: message }) }).catch(() => null);
    setSending(false);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) return setError(data?.error ?? "Your ticket wasn't sent. Try again.");
    setSubject("");
    setMessage("");
    setPriority("NORMAL");
    await load();
    setView(data.id);
  }

  const unread = tickets.filter((ticket) => ticket.unread).length;
  const current = tickets.find((ticket) => ticket.id === view);
  const inThread = view !== "list" && view !== "new";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? `Help, ${unread} new ${unread === 1 ? "reply" : "replies"}` : "Help"}
        title="Help"
        className="fixed bottom-[calc(168px+env(safe-area-inset-bottom))] end-[22px] z-30 grid h-12 w-12 place-items-center rounded-full bg-container text-on-container shadow-sm transition-transform active:scale-95 md:bottom-[118px] md:end-[43px]"
      >
        <AppIcon name="help" size={22} />
        {unread > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-on-accent">{unread}</span>}
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div key="shade" className="fixed inset-0 z-40 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              key="drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Help"
              initial={{ x: isRtl() ? "-100%" : "100%" }} // from the trailing edge
              animate={{ x: 0 }}
              exit={{ x: isRtl() ? "-100%" : "100%" }}
              transition={{ type: "tween", duration: 0.2, ease: "easeOut" }}
              className="liquid-glass fixed inset-y-0 end-0 z-50 flex w-full max-w-md flex-col rounded-s-2xl pb-[env(safe-area-inset-bottom)] pt-[var(--sx-safe-top)]"
            >
              <div className="flex items-center gap-2 border-b border-line p-3">
                {view !== "list" && (
                  <button type="button" onClick={() => { setView("list"); setError(""); }} aria-label="Back to your tickets" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-fg hover:bg-surface-muted"><AppIcon name="arrow-left" size={18} /></button>
                )}
                <h2 className="min-w-0 flex-1 truncate text-base font-bold text-fg">{view === "new" ? "New ticket" : current?.subject ?? "Help"}</h2>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-fg hover:bg-surface-muted"><AppIcon name="close" size={18} /></button>
              </div>

              {view === "list" && (
                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                  <button type="button" onClick={() => setView("new")} className="mb-3 w-full rounded-full bg-accent py-2.5 text-sm font-semibold text-on-accent">New ticket</button>
                  {!tickets.length && <p className="p-6 text-center text-sm text-muted">Ask a question, report a problem, or request more storage. Your admin replies here.</p>}
                  <ul className="space-y-1">
                    {tickets.map((ticket) => (
                      <li key={ticket.id}>
                        <button type="button" onClick={() => setView(ticket.id)} className="w-full rounded-2xl p-3 text-start hover:bg-surface-muted">
                          <span className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{ticket.subject}</span>
                            {ticket.unread && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-on-accent">New</span>}
                            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-muted">{ticket.status === "OPEN" ? "Open" : "Resolved"}</span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-muted">{ticket.preview}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {view === "new" && (
                <form onSubmit={create} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                  <label className="block text-xs font-semibold text-muted">
                    <span className="mb-1 block">Subject</span>
                    <input required maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="More transactions, a question, a problem…" className={fieldClass} />
                  </label>
                  <label className="block text-xs font-semibold text-muted">
                    <span className="mb-1 block">Priority</span>
                    <select value={priority} onChange={(e) => setPriority(e.target.value as (typeof PRIORITIES)[number])} className={fieldClass}>
                      <option value="LOW">Low</option>
                      <option value="NORMAL">Normal</option>
                      <option value="HIGH">High</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-muted">
                    <span className="mb-1 block">Message</span>
                    <textarea required rows={6} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} className={`${fieldClass} resize-none`} />
                  </label>
                  {error && <p role="alert" className="text-xs font-semibold text-expense">{error}</p>}
                  <button type="submit" disabled={sending || !subject.trim() || !message.trim()} className="w-full rounded-full bg-accent py-2.5 text-sm font-semibold text-on-accent disabled:opacity-50">{sending ? "Sending…" : "Send"}</button>
                </form>
              )}

              {inThread && <SupportThread ticketId={view} viewerIsAdmin={false} onChanged={load} />}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
