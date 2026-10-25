"use client";

import { useEffect, useState } from "react";

// Cashew's sidebar clock (SidebarClock): the time large, then the weekday and the date, in this browser's locale and
// time zone. It renders only after mount (the server can't know the time zone) and keeps its height meanwhile.
export function SidebarClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    let interval: number | undefined;
    // Tick on the minute, then every minute.
    const first = window.setTimeout(() => {
      setNow(new Date());
      interval = window.setInterval(() => setNow(new Date()), 60_000);
    }, 60_000 - (Date.now() % 60_000));
    return () => { window.clearTimeout(first); window.clearInterval(interval); };
  }, []);

  const parts = now ? new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).formatToParts(now) : [];
  const period = parts.find((p) => p.type === "dayPeriod")?.value;
  const time = parts.filter((p) => p.type !== "dayPeriod").map((p) => p.value).join("").trim();

  return (
    <div className="flex h-[124px] flex-col items-center justify-center text-center" aria-hidden={!now}>
      {now && (
        <>
          <p className="text-[52px] font-bold leading-none text-sb">
            {time}
            {period && <span className="ml-1.5 text-[26px]">{period}</span>}
          </p>
          <p className="mt-1.5 text-xl font-bold text-sb-muted">{now.toLocaleDateString([], { weekday: "long" })}</p>
          <p className="text-base text-sb-muted">{now.toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" })}</p>
        </>
      )}
    </div>
  );
}
