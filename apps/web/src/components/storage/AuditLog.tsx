"use client";

import { useCallback, useEffect, useState } from "react";
import { api, Card, input, secondary, when } from "./ui";

type Entry = { id: string; at: string; who: string; area: string; action: string; target: string | null; details: Record<string, unknown> | null };

// Who changed what in Data & Storage and the accounts, newest first, filtered by admin and by action.
export function AuditLog() {
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const [data, setData] = useState<{ entries: Entry[]; admins: { id: string; name: string }[]; actions: string[] } | null>(null);
  const [more, setMore] = useState(true);

  const load = useCallback(async (before?: string) => {
    const q = new URLSearchParams({ ...(actor ? { actor } : {}), ...(action ? { action } : {}), ...(before ? { before } : {}) });
    const d = await api<{ entries: Entry[]; admins: { id: string; name: string }[]; actions: string[] }>(`/audit?${q}`);
    setData((cur) => (before && cur ? { ...d, entries: [...cur.entries, ...d.entries] } : d));
    setMore(d.entries.length === 50);
  }, [actor, action]);
  useEffect(() => { load(); }, [load]);

  return (
    <Card title="Audit log" description="Who changed what: storage, exports, imports and accounts.">
      <div className="mb-2 flex flex-wrap justify-end gap-2">
        <select aria-label="Filter by admin" className={input} value={actor} onChange={(e) => setActor(e.target.value)}>
          <option value="">Everyone</option>
          {data?.admins.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          <option value="scheduled">Daily cron</option>
        </select>
        <select aria-label="Filter by action" className={input} value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All actions</option>
          {data?.actions.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <div className="max-h-96 overflow-auto rounded-card border border-line">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="sticky top-0 bg-surface-muted text-start text-xs text-muted"><tr><th className="px-3 py-1.5 font-medium">When</th><th className="px-3 py-1.5 font-medium">Who</th><th className="px-3 py-1.5 font-medium">What</th><th className="px-3 py-1.5 font-medium">Details</th></tr></thead>
          <tbody>
            {data?.entries.map((e) => (
              <tr key={e.id} className="border-t border-line align-top">
                <td className="whitespace-nowrap px-3 py-1.5 text-muted">{when(e.at)}</td>
                <td className="px-3 py-1.5">{e.who}</td>
                <td className="px-3 py-1.5">{e.action}{e.target && <span className="block text-xs text-muted">{e.target}</span>}</td>
                <td className="px-3 py-1.5 text-xs text-muted">{e.details ? Object.entries(e.details).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ") : ""}</td>
              </tr>
            ))}
            {data && !data.entries.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted">Nothing recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {more && data?.entries.length ? <button type="button" className={`${secondary} mt-2`} onClick={() => load(data.entries.at(-1)!.at)}>Load older</button> : null}
    </Card>
  );
}
