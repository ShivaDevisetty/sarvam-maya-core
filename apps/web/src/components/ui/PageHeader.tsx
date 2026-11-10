"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowLeft } from "@/components/icons/lucide";
import { useDisplay } from "@/components/DisplayProvider";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { CurrencyPickerDropdown } from "@/components/ui/CurrencyPickerDropdown";
import { AppIcon } from "@/components/icons/AppIcon";

// Cashew's page header (its PageFramework app bar): a big centred bold title, an optional back arrow at the left and
// the page's actions at the right. Once it scrolls away, a tinted bar with the title stays pinned to the top. The bar
// overlays the page (no height change, so nothing jumps), and the header sits outside the page's padding so the bar
// spans the whole width. With compact headers on (Settings > Appearance, Cashew's header height), the tinted bar shows
// from the start instead of the big title.
export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  const header = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const { compactHeader } = useDisplay();

  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setPinned(!entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [compactHeader]);

  const backLink = back && (
    <Link href={back.href} aria-label={back.label} title={back.label} className="grid h-10 w-10 place-items-center rounded-full text-fg transition-colors hover:bg-surface-muted">
      <ArrowLeft size={24} />
    </Link>
  );

  // The installed app has no pull-to-refresh (browsers don't offer it there, and globals.css stops the page bouncing), so
  // it gets a refresh button; in a browser tab the browser's own refresh does this. CSS shows it only when installed.
  const refresh = (
    <button
      type="button"
      onClick={() => window.location.reload()}
      aria-label="Refresh"
      title="Refresh"
      className="hidden h-10 w-10 place-items-center rounded-full text-fg transition-transform active:scale-95 motion-reduce:transition-none [@media(display-mode:standalone)]:grid"
    >
      <AppIcon name="refresh" size={20} />
    </button>
  );

  if (compactHeader) {
    return (
      <>
        <div className="sticky top-0 z-30 grid h-[calc(4rem+env(safe-area-inset-top))] grid-cols-[1fr_auto_1fr] items-center gap-3 bg-container px-5 pt-[env(safe-area-inset-top)] text-on-container shadow-[0_2px_10px_var(--shadow-color)] sm:px-8">
          <span className="flex items-center gap-1">{backLink}{refresh}</span>
          <h1 className="min-w-0 truncate text-center text-2xl font-bold max-sm:text-xl">{title}</h1>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* On phones the pinned bar keeps only the title and the bell; the rest sits just below it (and scrolls). */}
            <span className="contents max-sm:hidden"><CurrencyPickerDropdown />{actions}</span>
            <NotificationCenter />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 px-5 pt-3 sm:hidden"><CurrencyPickerDropdown />{actions}</div>
        {subtitle && <p className="px-5 pt-3 text-center text-sm text-muted sm:px-8">{subtitle}</p>}
      </>
    );
  }

  return (
    <>
      <div className="sticky top-0 z-30 h-0">
        <div
          aria-hidden
          className={clsx(
            "absolute inset-x-0 top-0 flex h-[calc(4rem+env(safe-area-inset-top))] items-center justify-center bg-container px-16 pt-[env(safe-area-inset-top)] text-on-container shadow-[0_2px_10px_var(--shadow-color)] transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none",
            pinned ? "opacity-100" : "pointer-events-none -translate-y-2 opacity-0",
          )}
        >
          <span className="truncate text-2xl font-bold">{title}</span>
        </div>
      </div>
      <div ref={header} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 max-sm:relative px-5 pb-1 pt-[max(env(safe-area-inset-top),1.75rem)] sm:px-8 sm:pt-[max(env(safe-area-inset-top),2.25rem)]">
        <span className="flex items-center gap-1">{backLink}{refresh}</span>
        <h1 className="min-w-0 text-center text-[32px] font-bold leading-tight sm:text-[38px]">{title}</h1>
        {/* On phones the title would be squeezed under the actions, so they take a row of their own below it; the bell
            stays beside the title. From sm up, all of them sit at the right. */}
        <div className="flex flex-wrap items-center justify-end gap-2 max-sm:contents">
          <div className="flex flex-wrap items-center justify-end gap-2 empty:hidden max-sm:col-span-3 max-sm:row-start-2 max-sm:justify-center">
            <CurrencyPickerDropdown />
            {actions}
          </div>
          <span className="flex max-sm:col-start-3 max-sm:row-start-1 max-sm:justify-self-end"><NotificationCenter /></span>
        </div>
      </div>
      {subtitle && <p className="px-5 text-center text-sm text-muted sm:px-8">{subtitle}</p>}
    </>
  );
}
