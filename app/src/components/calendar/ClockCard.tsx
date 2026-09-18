"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";

export function ClockCard({ timezones = ["Asia/Kolkata", "America/New_York"] }: { timezones?: string[] }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return <Card tint="lilac" className="overflow-hidden"><div className="flex items-end justify-between gap-4"><div><p className="text-sm font-medium text-violet-700">Local time</p><p className="mt-3 text-5xl font-bold tracking-tight text-violet-950">{time}</p><p className="mt-1 text-xs font-semibold uppercase tracking-[0.25em] text-violet-600">{now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</p></div><div className="hidden h-20 w-px bg-violet-300/60 sm:block" /><div className="space-y-3 text-right text-xs text-violet-800">{timezones.map((zone) => <div key={zone}><p className="font-semibold">{zone.split("/").pop()?.replace("_", " ")}</p><p>{now.toLocaleTimeString([], { timeZone: zone, hour: "numeric", minute: "2-digit" })}</p></div>)}</div></div></Card>;
}
