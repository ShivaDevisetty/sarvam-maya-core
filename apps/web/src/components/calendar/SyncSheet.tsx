"use client";

import { useEffect, useState } from "react";
import { Copy } from "@/components/icons/lucide";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { FEED_LABEL, FEED_LAYERS, type FeedLayer } from "@/lib/calendarFeedCore";
import { Switch } from "./CalendarsSheet";

// "Sync to Google Calendar" (ADR 0022): one private link that Google Calendar and an iPhone subscribe to. One way: the
// dates show there and update when each app re-reads the link; they're changed here, not there.
type Feed = { url: string; layers: string[]; amounts: boolean };
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } };

export function SyncSheet({ onClose }: { onClose: () => void }) {
  const [feed, setFeed] = useState<Feed | null | undefined | "failed">(undefined); // undefined: loading; "failed": couldn't tell whether a link exists
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<"reset" | "off" | null>(null);

  async function call(method: "GET" | "POST" | "PATCH" | "DELETE", body?: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const res = await fetch("/api/calendar/feed", { method, cache: "no-store", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    // A failed first load never offers "Make my link": that would replace a link Google may already use.
    if (!res?.ok) { if (method === "GET") setFeed("failed"); else setError(data?.error ?? "That didn't work. Check your connection and try again."); return; }
    setFeed(data.feed);
    setConfirm(null);
  }
  useEffect(() => { call("GET"); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function copy() {
    if (!feed || feed === "failed") return;
    try { await navigator.clipboard.writeText(feed.url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { (document.getElementById("feed-url") as HTMLInputElement | null)?.select(); }
  }
  const toggle = (layer: FeedLayer) => feed && feed !== "failed" && call("PATCH", { layers: feed.layers.includes(layer) ? feed.layers.filter((l) => l !== layer) : [...feed.layers, layer], timeZone: zone() });

  return (
    <Sheet label="Sync to Google Calendar" onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-2xl font-bold">Sync to Google Calendar</h2>
        <SheetCloseButton className="hit grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-muted text-muted" />
      </div>
      <p className="text-sm text-muted">One private link puts your Sarvix dates in Google Calendar and on your iPhone, beside your own calendars. They update by themselves when each app re-reads the link: Google on its own schedule (often a few hours, up to about a day), the iPhone on its own refresh setting. One way: change them here, not there.</p>
      {feed === undefined ? (
        <p className="py-4 text-sm text-muted">Loading…</p>
      ) : feed === "failed" ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 py-2 text-sm">
          <span className="min-w-0 flex-1 text-expense">Couldn&apos;t load your link. Check your connection.</span>
          <button type="button" disabled={busy} onClick={() => call("GET")} className="h-10 rounded-full bg-surface-muted px-4 font-bold disabled:opacity-50">Try again</button>
        </div>
      ) : feed === null ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">Includes your events, To-Do tasks, bills, renewals, birthdays, trips and ID dates from 3 months ago to a year ahead. Holidays, notes and amounts stay out.</p>
          <button type="button" disabled={busy} onClick={() => call("POST", { timeZone: zone() })} className="h-11 self-start rounded-full bg-accent px-5 text-sm font-bold text-on-accent disabled:opacity-50">{busy ? "Making the link…" : "Make my link"}</button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex min-w-0 items-center gap-2 rounded-2xl bg-surface-muted p-2 pl-3">
            <label htmlFor="feed-url" className="sr-only">Your private link</label>
            <input id="feed-url" readOnly value={feed.url} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 bg-transparent text-xs text-fg outline-none" />
            <button type="button" onClick={copy} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-bold"><Copy size={14} aria-hidden />{copied ? "Copied" : "Copy"}</button>
          </div>
          <div className="text-sm">
            <p className="font-bold">Google Calendar <span className="font-normal text-muted">(on a computer)</span></p>
            <ol className="ml-5 list-decimal text-muted"><li>Other calendars › + › From URL</li><li>Paste the link › Add calendar</li></ol>
          </div>
          <div className="text-sm">
            <p className="font-bold">iPhone</p>
            <ol className="ml-5 list-decimal text-muted"><li>Settings › Calendar (under Apps on newer iOS) › Accounts</li><li>Add Account › Other › Add Subscribed Calendar</li><li>Paste the link › Next › Save</li></ol>
          </div>
          <section aria-label="What the link includes">
            <p className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">What it includes</p>
            <ul>
              {FEED_LAYERS.map((l) => (
                <li key={l} className="flex min-h-11 items-center gap-3 border-t border-line first:border-t-0">
                  <span className="min-w-0 flex-1 text-sm font-medium">{FEED_LABEL[l]}</span>
                  <Switch on={feed.layers.includes(l)} label={FEED_LABEL[l]} disabled={busy} onChange={() => toggle(l)} />
                </li>
              ))}
              <li className="flex min-h-11 items-center gap-3 border-t border-line">
                <span className="min-w-0 flex-1 text-sm font-medium">Amounts on bills and renewals</span>
                <Switch on={feed.amounts} label="Amounts on bills and renewals" disabled={busy} onChange={() => call("PATCH", { amounts: !feed.amounts })} />
              </li>
            </ul>
          </section>
          <p className="text-xs text-muted">Anyone with the link can see these dates, so keep it to yourself. A new link stops the old one at once (a copy Google already fetched can take up to an hour to drop).</p>
          {confirm ? (
            <div role="alert" className="flex flex-wrap items-center gap-2 rounded-2xl bg-tint-pink p-3 text-sm">
              <span className="min-w-0 flex-1 text-fg">{confirm === "reset" ? "Make a new link? Google and your iPhone stop updating until you add the new one." : "Turn the link off? Google and your iPhone stop updating."}</span>
              <button type="button" onClick={() => setConfirm(null)} className="h-9 rounded-full bg-surface px-4 font-bold">Cancel</button>
              <button type="button" disabled={busy} onClick={() => call(confirm === "reset" ? "POST" : "DELETE", confirm === "reset" ? { timeZone: zone() } : undefined)} className="h-9 rounded-full bg-expense px-4 font-bold text-surface disabled:opacity-50">{confirm === "reset" ? "New link" : "Turn off"}</button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setConfirm("reset")} className="h-10 rounded-full bg-surface-muted px-4 text-sm font-bold">New link</button>
              <button type="button" onClick={() => setConfirm("off")} className="h-10 rounded-full bg-surface-muted px-4 text-sm font-bold text-expense">Turn off</button>
            </div>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-expense">{error}</p>}
    </Sheet>
  );
}
