"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AppIcon } from "@/components/icons/AppIcon";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { DemoBadge } from "@/components/ui/LiveNumber";
import { SarvixStag } from "@/components/brand/SarvixLockup";
import { groupsOf } from "@/components/sidebar/nav-config";
import { navFromLayout, type NavLayout } from "@/components/sidebar/navLayout";
import { MEMBER_HOME, memberCanOpen, quickAddFor } from "@/lib/admins";
import { signOutAndClear } from "@/lib/signOutClean";
import { useDesktop } from "@/lib/useDesktop";

const PILL_MOVE = { duration: 0.3, ease: [0.22, 1, 0.36, 1] } as const; // Sarvix's indicator curve, kept under 300 ms
const onRoute = (route: string, pathname: string) => pathname === route || pathname.startsWith(`${route}/`);

// Laptops only: Sarvix's top bar (ADR 0024), four pills across the top of every page. The brand; this account's sidebar
// groups as tabs, a solid pill on the open one; search, quick add and the bell; and the account, whose menu holds
// Account, Settings and Sign out. The rail (components/Sidebar.tsx) lists every page. Phones keep the bottom bar.
// The role comes from the layout, and a member's tabs and quick actions are only their pages.
export function TopBar({ role, name, avatarUrl, navLayout = null }: { role: string; name: string | null; avatarUrl: string | null; navLayout?: NavLayout | null }) {
  const desktop = useDesktop();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState<"add" | "account" | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const menus = useRef<HTMLDivElement>(null);
  const member = role === "MEMBER";
  const groups = useMemo(() => groupsOf(navFromLayout(navLayout).filter((node) => node.heading || !member || memberCanOpen(node.route))), [navLayout, member]);

  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menus.current?.contains(event.target as Node)) setOpen(null);
    };
    window.addEventListener("keydown", close);
    window.addEventListener("mousedown", close);
    return () => { window.removeEventListener("keydown", close); window.removeEventListener("mousedown", close); };
  }, [open]);

  if (!desktop) return null;
  const displayName = name || "Account";
  const pill = "flex h-[60px] items-center rounded-full bg-[var(--surface)]";
  const menuItem = "flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-sm text-fg hover:bg-surface-muted";

  return (
    <header ref={menus} data-topbar className="relative z-30 flex items-center gap-4 px-4 pt-4">
      {/* The mark stands on the frame with nothing behind it: the stag, SARVIX with an orange full stop, and CORE under it
          in bold orange (theme/sarvix.css). Small laptops keep the stag only, so the tabs have room. */}
      <Link href={member ? MEMBER_HOME : "/dashboard"} aria-label="Sarvix Core, Home" className="flex h-[60px] shrink-0 items-center gap-3 pr-2">
        <SarvixStag size={58} />
        <span aria-hidden="true" className="hidden leading-none lg:grid">
          <span className="brand-wordmark text-[27px]">SARVIX<span className="topbar-mark-dot">.</span></span>
          <span className="brand-wordmark topbar-mark-core mt-[5px] text-[12.5px]">CORE</span>
        </span>
      </Link>

      <nav aria-label="Groups" className={`${pill} mx-auto min-w-0 gap-2 overflow-x-auto p-[7px] [scrollbar-width:none]`}>
        {groups.map((group) => {
          const active = group.links.some((link) => onRoute(link.route, pathname));
          return (
            <Link key={group.label} href={group.links[0].route} aria-current={active ? "page" : undefined}
              className={`relative grid h-[46px] shrink-0 place-items-center rounded-full px-3 text-sm transition-colors duration-300 lg:px-[17px] lg:text-[15.5px] ${active ? "text-[var(--btn-fg)]" : "text-muted hover:text-fg"}`}>
              {active && <motion.span layoutId="topbar-pill" transition={PILL_MOVE} aria-hidden className="absolute inset-0 rounded-full bg-[var(--btn-bg)]" />}
              <span className="relative whitespace-nowrap">{group.label}</span>
            </Link>
          );
        })}
      </nav>

      <DemoBadge short />
      <div className={`${pill} shrink-0 gap-1.5 px-2.5`}>
        <button type="button" onClick={() => window.dispatchEvent(new Event("palette:open"))} aria-label="Search everything" title="Search everything (Ctrl K)"
          className="grid h-11 w-11 place-items-center rounded-full text-fg hover:bg-surface-muted">
          <AppIcon name="search" size={20} />
        </button>
        <div className="relative">
          <button type="button" onClick={() => setOpen(open === "add" ? null : "add")} aria-label="Quick add" aria-haspopup="menu" aria-expanded={open === "add"}
            className="grid h-11 w-11 place-items-center rounded-full bg-[var(--btn-bg)] text-[var(--btn-fg)]">
            <AppIcon name="add" size={20} />
          </button>
          {open === "add" && (
            <ul role="menu" aria-label="Quick add" className="liquid-glass absolute right-0 top-14 z-50 w-56 rounded-2xl p-1.5">
              {quickAddFor(role).map((action) => (
                <li key={action.route} role="none">
                  <button type="button" role="menuitem" className={menuItem}
                    onClick={() => { setOpen(null); router.push(action.route); window.dispatchEvent(new CustomEvent(action.event)); }}>
                    {action.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <span className="grid h-11 w-11 place-items-center rounded-full"><NotificationCenter /></span>
      </div>

      <div className="relative shrink-0">
        <button type="button" onClick={() => setOpen(open === "account" ? null : "account")} aria-haspopup="menu" aria-expanded={open === "account"}
          aria-label={`Account: ${displayName}`} className={`${pill} gap-2.5 pl-2 pr-3 hover:bg-surface-muted lg:pr-4`}>
          {avatarUrl && !photoFailed ? (
            <FramedPhoto url={avatarUrl} onError={() => setPhotoFailed(true)} className="h-11 w-11 rounded-full" />
          ) : (
            <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full bg-container text-sm font-bold text-on-container">{displayName.charAt(0).toUpperCase()}</span>
          )}
          <span className="hidden text-left leading-tight lg:grid">
            <span title={displayName} className="max-w-[160px] truncate text-[15px] font-medium">{displayName}</span>
            <span className="text-xs text-muted">{member ? "Member" : "Administrator"}</span>
          </span>
          <AppIcon name="arrow-down" size={16} className={`text-muted transition-transform duration-300 ${open === "account" ? "rotate-180" : ""}`} />
        </button>
        {open === "account" && (
          <div role="menu" aria-label="Account" className="liquid-glass absolute right-0 top-[68px] z-50 w-60 rounded-2xl p-1.5">
            <Link role="menuitem" href="/account" className={menuItem}><AppIcon name="key" size={18} />Account</Link>
            {!member && <Link role="menuitem" href="/settings" className={menuItem}><AppIcon name="settings" size={18} />Settings</Link>}
            <button type="button" role="menuitem" onClick={() => signOutAndClear()} className={`${menuItem} text-danger hover:bg-danger/10`}>
              <AppIcon name="logout" size={18} />Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
