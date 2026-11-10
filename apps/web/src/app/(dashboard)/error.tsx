"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/AppIcon";
import { useStartPage } from "@/components/StartPage";
import { reportError } from "@/lib/reportError";

// A page that crashed: the sidebar stays, this replaces the page, and the error goes to the built-in error log.
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError("boundary", error), [error]);
  const start = useStartPage(); // Home for the admin, a member's own start page (set by the layout from the server)
  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-16 sm:px-5">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-card bg-surface p-6 text-center shadow-card sm:p-8">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-container text-on-container"><AppIcon name="warning" size={28} /></div>
        <div>
          <h1 className="text-xl font-bold text-fg">This page hit a problem</h1>
          <p className="mt-1 text-sm text-muted">It&apos;s been noted in the error log. Your data is safe; try the page again.</p>
        </div>
        <div className="flex w-full flex-col gap-2">
          <button type="button" onClick={reset} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent">Try again</button>
          <Link href={start.href} className="rounded-full px-5 py-2.5 text-sm font-semibold text-fg">Go to {start.label}</Link>
        </div>
      </div>
    </div>
  );
}
