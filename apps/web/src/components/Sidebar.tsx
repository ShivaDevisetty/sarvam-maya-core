"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MEMBER_HOME, memberCanOpen } from "@/lib/admins";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import Link from "next/link";
import { signOutAndClear } from "@/lib/signOutClean";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { BOTTOM_NAV, MEMBER_BOTTOM_NAV, NAV, type NavNode } from "./sidebar/nav-config";
import { navFromLayout, type NavLayout } from "./sidebar/navLayout";
import { SidebarIcon } from "./icons/SidebarIcon";
import { SarvixStag, SarvixWordmark } from "./brand/SarvixLockup";
import { AppIcon } from "./icons/AppIcon";
import type { IconName } from "./icons/iconRegistry";
import { Buddy } from "@/components/buddy/Buddy";
import { useDesktop } from "@/lib/useDesktop";

interface SidebarProps {
  role: "ADMIN" | "MEMBER";
  userName?: string | null;
  avatarUrl?: string | null; // User.profilePhotoUrl; the initial shows when there is none
  buddyOutfit?: string | null; // User.buddyOutfit: the buddy's chosen outfit (null = automatic)
  navLayout?: NavLayout | null; // User.preferences.sidebar: this account's groups (null = nav-config's)
}

const PILL_MOVE = { duration: 0.25, ease: [0.33, 1, 0.68, 1] } as const; // ease-out, like Cashew's 250 ms switch
// Phone navigation bar, like Cashew's Home · Transactions · Budgets · More. More opens the full list.
const PHONE_BAR = ["dashboard", "expenses", "calendar", "tasks"];
const BAR_LABEL: Record<string, string> = { expenses: "Money" }; // shorter names in the phone bar

type NavLink = Extract<NavNode, { route: string }>;

// A link is active on its page and any page below it (e.g. /settings?section=data highlights Settings).
function isRouteActive(route: string, pathname: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

// While searching, only the matching links show (headings would just be noise); a heading match keeps its links.
function filterNav(nodes: NavNode[], query: string): NavNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  let headingMatches = false;
  return nodes.filter((node) => {
    if (node.heading) { headingMatches = node.label.toLowerCase().includes(q); return false; }
    return headingMatches || node.label.toLowerCase().includes(q);
  });
}

// Arrow/Home/End move focus between nav items inside the same container.
function handleNavKeys(event: ReactKeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const target = event.target as HTMLElement;
  if (target.tagName === "INPUT" && (event.key === "Home" || event.key === "End")) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-nav-item]")).filter((el) => el.offsetParent !== null);
  if (!items.length) return;
  const index = items.indexOf(document.activeElement as HTMLElement);
  let next = index;
  if (event.key === "ArrowDown") next = index < 0 ? 0 : Math.min(index + 1, items.length - 1);
  if (event.key === "ArrowUp") next = index < 0 ? items.length - 1 : Math.max(index - 1, 0);
  if (event.key === "Home") next = 0;
  if (event.key === "End") next = items.length - 1;
  event.preventDefault();
  items[next]?.focus();
}

// Selected item: a dark pill (Cashew's on laptops, rounder in the phone drawer) that glides to the new item.
function Pill({ id, rail }: { id: string; rail: boolean }) {
  return (
    <motion.span
      layoutId={id}
      aria-hidden
      transition={PILL_MOVE}
      className={clsx("pointer-events-none absolute inset-0 bg-sb-active", rail ? "rounded-xl" : "rounded-full")}
    />
  );
}

// Laptops only: the open tasks due by tonight (the To-Do count) and whether this account's Drive is connected (the card
// at the bottom). Both come from routes that check the role; the count refreshes on each page change.
function useRailData(member: boolean, pathname: string) {
  const desktop = useDesktop();
  const [due, setDue] = useState<number | null>(null);
  const [drive, setDrive] = useState<{ connected: boolean; email?: string } | null>(null);
  useEffect(() => {
    if (!desktop || member) return;
    fetch("/api/tasks?view=planned", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((tasks: { completed: boolean; dueDate: string | null }[] | null) => {
        if (!Array.isArray(tasks)) return;
        const tonight = new Date();
        tonight.setHours(24, 0, 0, 0);
        setDue(tasks.filter((t) => !t.completed && t.dueDate && new Date(t.dueDate) < tonight).length);
      })
      .catch(() => undefined);
  }, [desktop, member, pathname]);
  useEffect(() => {
    if (!desktop) return;
    fetch("/api/storage/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => s && setDrive({ connected: Boolean(s.connected), email: s.email ?? undefined }))
      .catch(() => undefined);
  }, [desktop]);
  return { due, drive };
}

export function Sidebar({ role, userName, avatarUrl, buddyOutfit = null, navLayout = null }: SidebarProps) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

  // Admins see every item, in this account's groups; a member sees their pages. The filter applies the drawer's search box.
  const member = role === "MEMBER";
  const memberNav = (nodes: NavNode[]) => nodes.filter((node, i) => {
    if (!member) return true;
    if (!node.heading) return memberCanOpen(node.route);
    const nextHeading = nodes.findIndex((other, j) => j > i && other.heading);
    return nodes.slice(i + 1, nextHeading < 0 ? undefined : nextHeading).some((other) => !other.heading && memberCanOpen(other.route));
  });
  const fullNav = useMemo(() => memberNav(navFromLayout(navLayout)), [navLayout, member]); // eslint-disable-line react-hooks/exhaustive-deps
  const drawerNav = useMemo(() => filterNav(fullNav, query), [fullNav, query]);
  const { due, drive } = useRailData(member, pathname);

  // A member who lands on another page (Home, a bookmark) goes to their own. The pages' APIs refuse them anyway.
  const router = useRouter();
  useEffect(() => {
    if (member && !memberCanOpen(pathname)) router.replace(MEMBER_HOME);
  }, [member, pathname, router]);

  const displayName = userName?.trim() || "Admin";
  const roleLabel = role === "ADMIN" ? "Administrator" : "User";
  const initial = displayName.charAt(0).toUpperCase();
  const [avatarFailed, setAvatarFailed] = useState(false);
  useEffect(() => setAvatarFailed(false), [avatarUrl]);
  const searchKey = search.toString();

  // Close the drawer after navigating.
  useEffect(() => setDrawerOpen(false), [pathname, searchKey]);

  useEffect(() => {
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setDrawerOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  // `rail` is the laptop sidebar (the web layout: compact rows, counts, the Drive card); otherwise the phone's More drawer.
  const renderPanel = (rail: boolean) => {
    const pillId = rail ? "sb-pill-rail" : "sb-pill-drawer";
    const renderNode = (node: NavNode) =>
      node.heading ? (
        <li key={node.id} className={clsx("font-bold uppercase tracking-[0.06em] text-sb-muted", rail ? "px-3 pb-1 pt-3 text-[11px]" : "px-5 pb-1 pt-4 text-xs")}>
          {node.label}
        </li>
      ) : (
        <li key={node.id}>
          <NavLeaf node={node} pillId={pillId} rail={rail} active={isRouteActive(node.route, pathname)} count={rail && node.id === "tasks" && due ? due : null} />
        </li>
      );

    return (
      // On a short laptop screen the whole panel scrolls, so no module hides inside an inner scroll area.
      <div className={clsx("sb-glass flex h-full flex-col text-sb", rail ? "overflow-y-auto overflow-x-hidden rounded-card px-3 py-4 [scrollbar-width:thin]" : "overflow-hidden rounded-r-[16px] border-r-0 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]")}>
        {/* The Sarvix brand, the same for every account */}
        <div className={clsx("relative flex items-center", rail ? "px-1 pb-3" : "px-3 pb-1 pt-4 pr-14")}>
          <div className="flex min-w-0 items-center gap-2">
            <SarvixStag size={rail ? 40 : 60} />
            <SarvixWordmark muted="text-sb-muted" />
          </div>
          {!rail && (
            <button
              ref={drawerCloseRef}
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3 grid h-10 w-10 shrink-0 place-items-center rounded-full text-sb hover:bg-sb-hover"
            >
              <AppIcon name="close" size={22} />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav aria-label="Main" className={clsx("flex flex-1 flex-col", !rail && "min-h-0")} onKeyDown={handleNavKeys}>
          {!rail && (
            <div className="mx-3 mt-3 flex items-center gap-2 rounded-full bg-sb-input py-1.5 pl-4 pr-1.5">
              <AppIcon name="search" size={20} className="shrink-0 text-sb-muted" />
              <input
                data-nav-item
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search modules"
                aria-label="Filter modules"
                className="min-w-0 flex-1 bg-transparent py-1 text-sm text-sb outline-none placeholder:text-sb-dim"
              />
            </div>
          )}

          <ul className={clsx("flex flex-col gap-0.5", !rail && "mt-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-1.5 pb-2 [scrollbar-width:none]")}>
            {(rail ? fullNav : drawerNav).map(renderNode)}
            {!rail && drawerNav.length === 0 && <li className="px-5 py-2 text-sm text-sb-muted">No matching modules</li>}
          </ul>

          {rail ? <div className="flex-1" /> : <div className="mx-4 h-[3px] rounded-full bg-sb-line" />}

          {/* Vault, Settings and Sign out */}
          <ul className={clsx("flex flex-col gap-0.5", rail ? "pt-2" : "px-1.5 py-2")}>
            {(member ? MEMBER_BOTTOM_NAV : BOTTOM_NAV).map(renderNode)}
            <li>
              <button
                type="button"
                data-nav-item
                onClick={() => signOutAndClear()}
                className={clsx(
                  "relative flex w-full items-center text-sb-danger hover:bg-danger/10",
                  rail ? "h-[34px] gap-3 rounded-xl px-3 text-sm font-medium" : "gap-[15px] rounded-full px-5 py-2.5 text-base",
                )}
              >
                <AppIcon name="logout" size={rail ? 18 : 24} className="shrink-0" />
                <span className="truncate whitespace-nowrap">Sign out</span>
              </button>
            </li>
          </ul>
        </nav>

        {rail ? (
          // This account's own Google Drive, where its files go (ADR 0011).
          <div className="mt-3 flex flex-col gap-2 rounded-2xl bg-accent p-3.5 text-on-accent">
            <span className="text-[13.5px] font-bold">Your Google Drive</span>
            <span className="truncate text-xs">{drive === null ? "…" : drive.connected ? drive.email ?? "Connected" : "Not connected"}</span>
            <Link href={member ? "/account" : "/files"} className="grid h-[34px] place-items-center rounded-xl bg-on-accent text-[13px] font-bold text-accent">
              {member ? "Open Account" : "Open Files"}
            </Link>
          </div>
        ) : (
          <>
            <div className="mx-4 h-[3px] rounded-full bg-sb-line" />
            {/* Profile and buddy */}
            <div className="flex items-center gap-3 px-4 py-3">
              {avatarUrl && !avatarFailed ? (
                <FramedPhoto url={avatarUrl} onError={() => setAvatarFailed(true)} className="h-9 w-9 rounded-full" />
              ) : (
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-container text-sm font-bold text-on-container">{initial}</div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-sb">{displayName}</p>
                <p className="truncate text-xs text-sb-muted">{roleLabel}</p>
              </div>
              <Buddy initial={buddyOutfit} />
            </div>
          </>
        )}
      </div>
    );
  };

  const barLinks = PHONE_BAR.map((id) => NAV.find((node): node is NavLink => node.id === id && !node.heading)).filter((node): node is NavLink => Boolean(node) && (!member || memberCanOpen(node!.route)));
  const onBarPage = barLinks.some((node) => isRouteActive(node.route, pathname));

  return (
    <>
      <aside className="sticky top-0 z-40 hidden h-dvh w-[284px] shrink-0 self-start py-4 pl-4 md:block">
        {renderPanel(true)}
      </aside>

      {/* Phone: Cashew's navigation bar */}
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex bg-[var(--nav-bg)] pb-[env(safe-area-inset-bottom)] shadow-sm md:hidden"
      >
        {barLinks.map((node) => (
          <BarItem key={node.id} href={node.route} icon={node.icon} label={BAR_LABEL[node.id] ?? node.label} active={!drawerOpen && isRouteActive(node.route, pathname)} />
        ))}
        <BarItem icon="menu" label="More" active={drawerOpen || !onBarPage} onClick={() => setDrawerOpen(true)} expanded={drawerOpen} />
      </nav>

      <AnimatePresence>
        {drawerOpen && (
          <div className="md:hidden">
            <motion.div
              key="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-black/40"
            />
            <motion.aside
              key="drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: "-105%" }}
              animate={{ x: 0 }}
              exit={{ x: "-105%" }}
              transition={{ duration: 0.28, ease: [0.33, 1, 0.68, 1] }}
              className="fixed bottom-0 left-0 top-0 z-50 w-[min(300px,calc(100vw-3rem))]"
            >
              {renderPanel(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

// A sidebar link: on laptops a compact 34px row (18px icon, 14px label, the To-Do count); in the phone drawer Cashew's
// pill row (24px icon, 16px label).
function NavLeaf({ node, pillId, rail, active, count }: { node: NavLink; pillId: string; rail: boolean; active: boolean; count: number | null }) {
  return (
    <Link
      href={node.route}
      data-nav-item
      aria-current={active ? "page" : undefined}
      onClick={node.route === "/dashboard" ? () => window.dispatchEvent(new Event("mood:replay")) : undefined}
      className={clsx(
        "mi-host group relative flex items-center",
        rail ? "h-[34px] gap-3 rounded-xl px-3 text-sm" : "gap-[15px] rounded-full px-5 py-2.5 text-base",
        active ? "font-bold text-sb-active-fg" : "font-medium text-sb hover:bg-sb-hover"
      )}
    >
      {active && <Pill id={pillId} rail={rail} />}
      <SidebarIcon name={node.icon} size={rail ? 18 : 24} className={clsx("relative", active ? "text-sb-active-fg" : "text-sb-icon")} />
      <span className="relative min-w-0 flex-1 truncate whitespace-nowrap">{node.label}</span>
      {count !== null && (
        <span aria-label={`${count} due`} className={clsx("relative grid h-5 min-w-[22px] place-items-center rounded-full px-1.5 text-[11px] font-bold", active ? "bg-sb-active-fg/20 text-sb-active-fg" : "bg-surface-muted text-muted")}>{count}</span>
      )}
    </Link>
  );
}

// One destination in the phone navigation bar: a 64×32 pill behind the icon when selected, the label below.
function BarItem({ href, icon, label, active, onClick, expanded }: { href?: string; icon: IconName; label: string; active: boolean; onClick?: () => void; expanded?: boolean }) {
  const body = (
    <>
      <span className={clsx("grid h-8 w-14 place-items-center rounded-full transition-colors duration-200", active && "bg-[var(--nav-indicator)] text-on-container")}>
        <AppIcon name={icon} size={24} />
      </span>
      <span className={clsx("max-w-full truncate text-[12px]", active && "font-bold")}>{label}</span>
    </>
  );
  const className = "flex h-20 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-fg";
  return href ? (
    <Link href={href} aria-current={active ? "page" : undefined} className={className}>{body}</Link>
  ) : (
    <button type="button" onClick={onClick} aria-expanded={expanded} aria-label="More modules" className={className}>{body}</button>
  );
}
