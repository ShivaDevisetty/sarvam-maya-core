"use client";

import { useEffect } from "react";
import "./globals.css";
import { reportError } from "@/lib/reportError";
import { paletteBootScript } from "@/theme/applyPalette";

// The whole app crashed, the layout included, so this page brings its own <html>. The error goes to the error log.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError("boundary", error), [error]);
  return (
    // The layout is gone, so this page applies the saved colours itself (light, dark or the system's), as the layout does.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The layout's viewport export is gone too; without this a phone draws the page at desktop width, zoomed out. */}
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <script dangerouslySetInnerHTML={{ __html: paletteBootScript() }} />
      </head>
      <body className="grid min-h-dvh place-items-center bg-surface-muted px-4 text-fg sm:px-5">
        <main className="flex w-full max-w-sm flex-col items-center gap-4 rounded-card bg-surface p-6 text-center shadow-card sm:p-8">
          <h1 className="text-xl font-bold">Sarvix Core hit a problem</h1>
          <p className="text-sm text-muted">It&apos;s been noted in the error log. Your data is safe; try again.</p>
          <button type="button" onClick={reset} className="w-full rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent">Try again</button>
        </main>
      </body>
    </html>
  );
}
