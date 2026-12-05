"use client";

import { useCallback, useEffect, useState } from "react";
import { FilterPills } from "@/components/ui/FilterPills";
import { SupportThread } from "@/components/support/SupportThread";
import type { TicketDto } from "@/lib/support";

type Filter = "OPEN" | "RESOLVED" | "ALL";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "ALL", label: "All" },
];

// Every member's tickets, with unread badges, a thread and one-click resolve (Settings > Users).
export function AdminSupportInbox() {
  const [tickets, setTickets] = useState<TicketDto[]>([]);
  const [filter, setFilter] = useState<Filter>("OPEN");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/support").catch(() => null);
    if (res?.ok) setTickets((await res.json()).tickets);
    else setError("Couldn't load the inbox.");
  }, []);
  useEffect(() => { load(); }, [load]);

  async function setStatus(ticket: TicketDto) {
    setError("");
    const status = ticket.status === "OPEN" ? "RESOLVED" : "OPEN";
    const res = await fetch("/api/support", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticketId: ticket.id, status }) }).catch(() => null);
    if (!res?.ok) return setError("That didn't save. Try again.");
    await load();
  }

  const shown = tickets.filter((ticket) => filter === "ALL" || ticket.status === filter);
  const current = tickets.find((ticket) => ticket.id === selected);
  const unread = tickets.filter((ticket) => ticket.unread).length;

  return (
    <section aria-label="Support inbox" className="rounded-card bg-surface p-5 shadow-md">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-fg">
          Support inbox
          {unread > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-on-accent">{unread} new</span>}
        </h2>
        <FilterPills<Filter> value={filter} onChange={setFilter} options={FILTERS} />
      </div>
      {error && <p role="alert" className="mb-2 text-xs font-semibold text-expense">{error}</p>}

      <div className="grid min-h-[420px] gap-3 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <ul className="max-h-[480px] space-y-1 overflow-y-auto">
          {!shown.length && <li className="p-6 text-center text-sm text-muted">No tickets here.</li>}
          {shown.map((ticket) => (
            <li key={ticket.id}>
              <button type="button" onClick={() => setSelected(ticket.id)} aria-current={ticket.id === selected} className={`w-full rounded-2xl p-3 text-start ${ticket.id === selected ? "bg-container text-on-container" : "text-fg hover:bg-surface-muted"}`}>
                <span className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{ticket.subject}</span>
                  {ticket.unread && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-on-accent">New</span>}
                </span>
                <span className="mt-0.5 block truncate text-xs opacity-70">{ticket.user?.name} · {ticket.user?.email}</span>
                <span className="mt-0.5 block truncate text-xs opacity-70">{ticket.priority === "NORMAL" ? "" : `${ticket.priority === "HIGH" ? "High" : "Low"} · `}{ticket.preview}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex max-h-[480px] min-h-[420px] min-w-0 flex-col rounded-2xl bg-surface-muted/40">
          {current ? (
            <>
              <div className="flex items-center gap-2 border-b border-line p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-fg">{current.subject}</p>
                  <p className="truncate text-xs text-muted">{current.user?.name} · {current.user?.email}</p>
                </div>
                <button type="button" onClick={() => setStatus(current)} className="shrink-0 rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-on-accent">
                  {current.status === "OPEN" ? "Resolve" : "Reopen"}
                </button>
              </div>
              <SupportThread ticketId={current.id} viewerIsAdmin onChanged={load} />
            </>
          ) : (
            <p className="m-auto p-6 text-center text-sm text-muted">Choose a ticket to read and reply.</p>
          )}
        </div>
      </div>
    </section>
  );
}
