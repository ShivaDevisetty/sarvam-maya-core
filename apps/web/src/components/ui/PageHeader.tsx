"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { sectionOf } from "@/components/sidebar/nav-config";
import { ArrowLeft } from "@/components/icons/lucide";
import { useDisplay } from "@/components/DisplayProvider";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { CurrencyPickerDropdown } from "@/components/ui/CurrencyPickerDropdown";
import { AppIcon } from "@/components/icons/AppIcon";
import { useStartPage } from "@/components/StartPage";
import { useDesktop } from "@/lib/useDesktop";
import { DemoBadge } from "@/components/ui/LiveNumber";
import { AccountChip } from "@/components/mobile/AccountChip";
import { FavoriteStar } from "@/components/nav/FavoriteStar";
import { lastPrimary, primaryOf } from "@/lib/mobileNav";

// Sarvix's page header (its PageFramework app bar): a big centred bold title, an optional back arrow at the left and
// the page's actions at the right. Once it scrolls away, a tinted bar with the title stays pinned to the top. The bar
// overlays the page (no height change, so nothing jumps), and the header sits outside the page's padding so the bar
// spans the whole width. With compact headers on (Settings > Appearance, Sarvix's header height), the tinted bar shows
// from the start instead of the big title.
// The ₹ picker shows only where amounts are (`currency`, the money pages). Laptops have the bell in the top bar
// (components/TopBar.tsx), so the header shows it on phones only, and a breadcrumb under a left-aligned title.
export function PageHeader({ title, subtitle, actions, back, currency = false }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; currency?: boolean }) {
  const header = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const { compactHeader } = useDisplay();
  const desktop = useDesktop();
  const start = useStartPage();
  const pathname = usePathname();
  const section = sectionOf(pathname);
  const picker = currency && <CurrencyPickerDropdown />;
  // Phones: the bell, then the account's photo, which opens the full-screen Account page (not on Account itself).
  const bell = !desktop && <span className="flex items-center gap-1"><NotificationCenter />{pathname !== "/account" && pathname !== "/settings" && <AccountChip />}</span>;
  // Phones: a module, Account or Settings opens full screen without the navigation capsule, so its header gets a way
  // back to the primary page last open (lib/mobileNav.ts). Read after mounting: it lives in this tab's storage.
  const [phoneBack, setPhoneBack] = useState<string | null>(null);
  useEffect(() => setPhoneBack(!back && !primaryOf(pathname) ? lastPrimary(undefined, start.href) : null), [back, pathname, start.href]);

  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setPinned(!entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [compactHeader]);

  const backTo = back ?? (!desktop && phoneBack ? { href: phoneBack, label: "Back" } : null);
  const backLink = backTo && (
    <Link href={backTo.href} aria-label={backTo.label} title={backTo.label} className="grid h-10 w-10 place-items-center rounded-full text-fg transition-colors hover:bg-surface-muted">
      <ArrowLeft size={24} />
    </Link>
  );

  // Phones, on the four tab pages (no back arrow): ☰ opens the left drawer of Search, Favorites, Recent and Account
  // (components/nav/ShortcutsDrawer.tsx, ADR 0029); a swipe from the left edge does the same.
  const menuButton = !backTo && (
    <button type="button" onClick={() => window.dispatchEvent(new Event("sx:drawer"))} aria-label="Open the menu: search, favorites, recent, account"
      className="grid h-11 w-11 place-items-center rounded-full text-fg transition-colors hover:bg-surface-muted md:hidden">
      <AppIcon name="menu" size={22} />
    </button>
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
        <div className="sticky top-0 z-30 grid h-[calc(4rem+var(--sx-safe-top))] grid-cols-[1fr_auto_1fr] items-center gap-3 bg-container px-5 pt-[var(--sx-safe-top)] text-on-container shadow-[0_2px_10px_var(--shadow-color)] sm:px-8">
          <span className="flex items-center gap-1">{backLink || menuButton}{!desktop && <FavoriteStar />}{refresh}</span>
          <h1 className="min-w-0 truncate text-center text-2xl font-bold max-sm:text-xl">{title}</h1>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* On phones the pinned bar keeps only the title and the bell; the rest sits just below it (and scrolls). */}
            <span className="contents max-sm:hidden">{desktop && <FavoriteStar />}{picker}{actions}</span>
            {bell}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 px-5 pt-3 empty:hidden sm:hidden">{picker}{actions}</div>
        {subtitle && <p className="px-5 pt-3 text-center text-sm text-muted sm:px-8">{subtitle}</p>}
      </>
    );
  }

  return (
    <>
      {/* Phones only: laptops keep the top bar above the page instead. */}
      <div className="sticky top-0 z-30 h-0 md:hidden">
        <div
          aria-hidden
          className={clsx(
            "absolute inset-x-0 top-0 flex h-[calc(4rem+var(--sx-safe-top))] items-center justify-center bg-container px-16 pt-[var(--sx-safe-top)] text-on-container shadow-[0_2px_10px_var(--shadow-color)] transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none",
            pinned ? "opacity-100" : "pointer-events-none -translate-y-2 opacity-0",
          )}
        >
          <span className="truncate text-2xl font-bold">{title}</span>
        </div>
      </div>
      <div ref={header} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 max-sm:relative px-5 pb-1 pt-[max(var(--sx-safe-top),1.75rem)] sm:px-8 sm:pt-[max(var(--sx-safe-top),2.25rem)] md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-end md:px-6 md:pt-5">
        <span className="flex items-center gap-1">{backLink || menuButton}{!desktop && <FavoriteStar />}{refresh}</span>
        <div className="min-w-0 text-center md:text-start">
          <h1 data-page-title className="text-[32px] font-bold leading-tight sm:text-[38px] md:text-[30px]">{title}</h1>
          <nav aria-label="Breadcrumb" className="mt-1 hidden text-sm text-muted md:block">
            {section ?? <Link href={start.href} className="hover:text-fg">{start.label}</Link>} <span aria-hidden="true">›</span> {title}
          </nav>
        </div>
        {/* On phones the title would be squeezed under the actions, so they take a row of their own below it; the bell
            stays beside the title. From sm up, all of them sit at the right. */}
        <div className="flex flex-wrap items-center justify-end gap-2 max-sm:contents">
          <div className="flex flex-wrap items-center justify-end gap-2 empty:hidden max-sm:col-span-3 max-sm:row-start-2 max-sm:justify-center">
            {desktop && <FavoriteStar />}
            {picker}
            {actions}
          </div>
          {bell && <span className="flex max-sm:col-start-3 max-sm:row-start-1 max-sm:justify-self-end">{bell}</span>}
          {/* Phones have no top bar, so demo mode's badge sits under the title (CSS, not useDesktop, so it never flashes on a laptop). */}
          <span className="flex justify-center max-sm:col-span-3 md:hidden"><DemoBadge /></span>
        </div>
      </div>
      {subtitle && <p data-page-sub className="px-5 text-center text-sm text-muted sm:px-8 md:ps-9 md:pe-6 md:text-start">{subtitle}</p>}
    </>
  );
}
