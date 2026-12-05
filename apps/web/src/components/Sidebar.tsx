"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MEMBER_HOME, memberCanOpen } from "@/lib/admins";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import Link from "next/link";
import { signOutAndClear } from "@/lib/signOutClean";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import clsx from "clsx";
import { DUR, EASE_OUT } from "@/lib/motion";
import { BOTTOM_NAV, MEMBER_BOTTOM_NAV, NAV, type NavNode } from "./sidebar/nav-config";
import { navFromLayout, type NavLayout } from "./sidebar/navLayout";
import { toggleSavedTheme } from "@/theme/applyPalette";
import { SidebarIcon } from "./icons/SidebarIcon";
import { AppIcon } from "./icons/AppIcon";
import type { IconName } from "./icons/iconRegistry";
import { Buddy } from "@/components/buddy/Buddy";
import { useDesktop } from "@/lib/useDesktop";
import { useDisplay } from "@/components/DisplayProvider";
import { DriveBackup } from "./sidebar/DriveBackup";
import { PRIMARY_IDS, PRIMARY_LABEL, primaryOf, rememberPrimary, swipeCloses, swipeOpens, EDGE } from "@/lib/mobileNav";
import { fromLeading, isRtl } from "@/lib/dir";
import { MenuGrid } from "./nav/MenuGrid";
import { ShortcutsDrawer } from "./nav/ShortcutsDrawer";
import { pageShortcut, recordRecent } from "./nav/shortcutsStore";

interface SidebarProps {
  role: "ADMIN" | "MEMBER";
  userName?: string | null;
  avatarUrl?: string | null; // User.profilePhotoUrl; the initial shows when there is none
  buddyOutfit?: string | null; // User.buddyOutfit: the buddy's chosen outfit (null = automatic)
  navLayout?: NavLayout | null; // User.preferences.sidebar: this account's groups (null = nav-config's)
}

const PILL_MOVE = { duration: 0.25, ease: [0.33, 1, 0.68, 1] } as const; // ease-out, like Sarvix's 250 ms switch
// The rail opens from 60px (icons) to 240px (icons and names); the page beside it resizes with it. Remembered on this
// device only (a convenience, not an account setting).
const RAIL_KEY = "sx-rail-wide";
const RAIL_MOVE = { duration: 0.24, ease: [0.23, 1, 0.32, 1] } as const;
const LABEL_IN = { initial: { opacity: 0, x: -6 }, animate: { opacity: 1, x: 0 }, transition: { duration: 0.2, delay: 0.06, ease: [0.23, 1, 0.32, 1] } } as const;
// Phones (docs/mobile-ui/README.md, lib/mobileNav.ts, ADR 0029): a floating capsule with Home · Notes · Cashflow ·
// Vault · Menu on those four pages. Menu opens the full-screen grid of the eight modules; ☰ in the page header (the
// "sx:drawer" event) or a swipe right from the left edge opens the drawer of Search, Favorites, Recent and Account.

type NavLink = Extract<NavNode, { route: string }>;

// A link is active on its page and any page below it (e.g. /settings?section=data highlights Settings).
function isRouteActive(route: string, pathname: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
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

// Selected item: Sarvix's solid circle in the rail, a pill in the phone drawer, gliding to the new item.
function Pill({ id }: { id: string }) {
  return (
    <motion.span
      layoutId={id}
      aria-hidden
      transition={PILL_MOVE}
      className="pointer-events-none absolute inset-0 rounded-full bg-sb-active"
    />
  );
}

// Laptops only: the open tasks due by tonight (the To-Do count on the rail). The route checks the role; the count
// refreshes on each page change.
function useRailData(member: boolean, pathname: string) {
  const desktop = useDesktop();
  const [due, setDue] = useState<number | null>(null);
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
  return { due };
}

export function Sidebar({ role, userName, avatarUrl, buddyOutfit = null, navLayout = null }: SidebarProps) {
  const [tip, setTip] = useState<{ label: string; x: number; y: number } | null>(null);
  const [wide, setWide] = useState(false);
  const [settled, setSettled] = useState(false); // false until the saved width is applied, so a reload doesn't animate
  // The narrow rail is a pill; it takes the card's corners as it opens and goes back to a pill only once it has closed
  // (a pill's radius at 240px would clip the top and bottom items while it shrinks).
  const [round, setRound] = useState(true);
  const reduced = useReducedMotion();
  const desktop = useDesktop();
  const { animations } = useDisplay();
  useEffect(() => {
    try { if (localStorage.getItem(RAIL_KEY) === "1") { setWide(true); setRound(false); } } catch { /* storage blocked: start narrow */ }
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const toggleWide = () => {
    const opening = !wide;
    setTip(null);
    if (opening) setRound(false);
    setWide(opening);
    try { localStorage.setItem(RAIL_KEY, opening ? "1" : "0"); } catch { /* not remembered */ }
  };
  const railMove = !settled || reduced || animations === "off" ? { duration: 0 } : RAIL_MOVE;
  const pathname = usePathname();
  const search = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  // Phones: an open drawer adds a history entry, so the device's Back closes it instead of leaving the page. A module
  // opened from it replaces that entry (Link replace), so Back from the module returns to the page underneath.
  const pushed = useRef(false);
  const openDrawer = () => {
    setDrawerOpen(true);
    if (!pushed.current) { window.history.pushState({ ...window.history.state, sxDrawer: true }, ""); pushed.current = true; }
  };
  const closeDrawer = () => {
    setDrawerOpen(false);
    if (pushed.current) { pushed.current = false; window.history.back(); }
  };
  // The Menu grid covers the screen, so it takes a history entry too: the device's Back closes it first.
  const openMenu = () => {
    setMenuOpen(true);
    if (!pushed.current) { window.history.pushState({ ...window.history.state, sxDrawer: true }, ""); pushed.current = true; }
  };
  const closeMenu = () => {
    setMenuOpen(false);
    if (pushed.current) { pushed.current = false; window.history.back(); }
  };

  // Admins see every item, in this account's groups; a member sees their pages. The filter applies the drawer's search box.
  const member = role === "MEMBER";
  const memberNav = (nodes: NavNode[]) => nodes.filter((node, i) => {
    if (!member) return true;
    if (!node.heading) return memberCanOpen(node.route);
    const nextHeading = nodes.findIndex((other, j) => j > i && other.heading);
    return nodes.slice(i + 1, nextHeading < 0 ? undefined : nextHeading).some((other) => !other.heading && memberCanOpen(other.route));
  });
  const fullNav = useMemo(() => memberNav(navFromLayout(navLayout)), [navLayout, member]); // eslint-disable-line react-hooks/exhaustive-deps
  const { due } = useRailData(member, pathname);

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

  // Close the drawer after navigating (the module's link replaced the drawer's history entry), and remember the primary
  // page for the full-screen pages' back arrow.
  useEffect(() => {
    pushed.current = false; setDrawerOpen(false); setMenuOpen(false); rememberPrimary(pathname);
    const page = pageShortcut(pathname, new URLSearchParams(searchKey));
    recordRecent(page); // this account's Recent (the Vault is never recorded; null cancels a pending one)
  }, [pathname, searchKey]);
  // ☰ in the phone's page header.
  useEffect(() => {
    const open = () => { if (menuOpen) closeMenu(); openDrawer(); };
    window.addEventListener("sx:drawer", open);
    return () => window.removeEventListener("sx:drawer", open);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!drawerOpen && !menuOpen) return;
    const onPop = () => { if (pushed.current) { pushed.current = false; setDrawerOpen(false); setMenuOpen(false); } };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [drawerOpen, menuOpen]);
  // A swipe right from the left edge opens it, on the four capsule pages only. Nothing is cancelled, so the page and
  // the system keep their own gestures; the edge strip is narrow (lib/mobileNav.ts).
  const onPrimary = primaryOf(pathname) !== null;
  useEffect(() => {
    if (desktop || !onPrimary || drawerOpen) return;
    let start: { x: number; y: number } | null = null;
    const down = (event: TouchEvent) => { const t = event.touches[0]; start = t && fromLeading(t.clientX) <= EDGE ? { x: fromLeading(t.clientX), y: t.clientY } : null; }; // the leading edge: right in RTL
    const up = (event: TouchEvent) => {
      const t = event.changedTouches[0];
      if (start && t && swipeOpens(start.x, fromLeading(t.clientX) - start.x, t.clientY - start.y)) openDrawer();
      start = null;
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchend", up, { passive: true });
    return () => { window.removeEventListener("touchstart", down); window.removeEventListener("touchend", up); };
  }, [desktop, onPrimary, drawerOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const drawerSwipe = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeDrawer(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  // The rail: a name tooltip beside each icon on hover or keyboard focus.
  const tipFor = (label: string) => (wide ? {} : {
    onMouseEnter: (event: React.MouseEvent<HTMLElement>) => { const r = event.currentTarget.getBoundingClientRect(); setTip({ label, x: r.right + 10, y: r.top + r.height / 2 }); },
    onFocus: (event: React.FocusEvent<HTMLElement>) => { const r = event.currentTarget.getBoundingClientRect(); setTip({ label, x: r.right + 10, y: r.top + r.height / 2 }); },
    onMouseLeave: () => setTip(null), onBlur: () => setTip(null),
  });

  // `rail` is the laptop's round icon rail (Sarvix, ADR 0024); otherwise the phone's More drawer.
  const renderPanel = (rail: boolean) => {
    const pillId = rail ? "sb-pill-rail" : "sb-pill-drawer";
    const iconsOnly = rail && !wide;
    const renderNode = (node: NavNode) =>
      node.heading ? (
        <li key={node.id} aria-hidden="true" className={clsx("my-1.5 h-px bg-sb-line", !rail ? "mx-5" : iconsOnly ? "mx-auto w-6" : "mx-3")} />
      ) : (
        <li key={node.id}>
          <NavLeaf node={node} pillId={pillId} rail={rail} replace={!rail} iconsOnly={iconsOnly} active={isRouteActive(node.route, pathname)} count={rail && node.id === "tasks" && due ? due : null} labelIn={rail}
            {...(rail ? tipFor(node.id === "tasks" && due ? `${node.label} · ${due} due` : node.label) : {})} />
        </li>
      );

    return (
      // On a short laptop screen the whole panel scrolls, so no module hides inside an inner scroll area.
      <motion.div id={rail ? "sx-rail" : undefined} initial={false} animate={rail ? { width: wide ? 240 : 60 } : undefined} transition={railMove}
        onAnimationComplete={rail ? () => { if (!wide) setRound(true); } : undefined}
        onScroll={rail ? () => setTip(null) : undefined} className={clsx("sb-glass flex flex-col text-sb", rail ? clsx("max-h-[calc(100dvh-7rem)] overflow-y-auto overflow-x-hidden px-[9px] py-2 [scrollbar-width:none]", round ? "rounded-full" : "rounded-card") : "overflow-hidden rounded-e-[16px] border-e-0 pb-[env(safe-area-inset-bottom)] pt-[var(--sx-safe-top)]")}>
        {/* Navigation */}
        <nav aria-label="Main" className={clsx("flex flex-1 flex-col", !rail && "min-h-0")} onKeyDown={handleNavKeys}>
          {rail && (
            <button type="button" data-nav-item onClick={toggleWide} aria-expanded={wide} aria-controls="sx-rail" aria-label={wide ? "Collapse sidebar" : "Expand sidebar"} {...tipFor("Expand")}
              className="sx-press relative mb-1 flex h-[42px] w-full shrink-0 items-center gap-3 rounded-full bg-sb-hover px-3 text-sm font-medium text-sb">
              <AppIcon name="arrow-right" size={18} className={clsx("shrink-0 transition-transform duration-200", wide && "rotate-180")} />
              {wide && <motion.span {...LABEL_IN} className="whitespace-nowrap">Collapse</motion.span>}
            </button>
          )}
          <ul className={clsx("flex flex-col gap-0.5", !rail && "mt-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-1.5 pb-2 [scrollbar-width:none]")}>
            {fullNav.map(renderNode)}
          </ul>

          {rail && <div aria-hidden="true" className="mx-auto my-1.5 h-px w-6 bg-sb-line" />}

          {/* Vault, Settings and Sign out: the rail only. On phones Vault is in the capsule, and Settings and Sign out
              are on the Account page (the photo at the top right). */}
          <ul className={clsx("flex flex-col gap-0.5", rail ? "gap-1.5" : "hidden")}>
            {/* Light or dark, saved to this account (Sarvix keeps it on the rail). Admins only: /api/settings is theirs. */}
            {rail && !member && (
              <li>
                <button type="button" data-nav-item onClick={toggleSavedTheme} {...tipFor("Light or dark")} aria-label="Switch between light and dark"
                  className="relative flex h-[42px] w-full items-center gap-3 rounded-full px-3 text-sm font-medium text-sb hover:bg-sb-hover">
                  <AppIcon name="theme" size={18} className="shrink-0" />
                  {wide && <motion.span {...LABEL_IN} aria-hidden="true" className="truncate whitespace-nowrap">Light or dark</motion.span>}
                </button>
              </li>
            )}
            {(member ? MEMBER_BOTTOM_NAV : BOTTOM_NAV).map(renderNode)}
            <li>
              <button
                type="button"
                data-nav-item
                onClick={() => signOutAndClear()}
                {...(rail ? tipFor("Sign out") : {})}
                className={clsx(
                  "relative flex items-center text-sb-danger hover:bg-danger/10",
                  rail ? "h-[42px] w-full gap-3 rounded-full px-3 text-sm font-medium" : "w-full gap-[15px] rounded-full px-5 py-2.5 text-base",
                )}
              >
                <AppIcon name="logout" size={rail ? 18 : 24} className="shrink-0" />
                {rail && wide ? <motion.span {...LABEL_IN} className="truncate whitespace-nowrap">Sign out</motion.span>
                  : <span className={clsx("truncate whitespace-nowrap", iconsOnly && "sr-only")}>Sign out</span>}
              </button>
            </li>
          </ul>
          {rail && !member && <DriveBackup wide={wide} tip={tipFor} />}
        </nav>

      </motion.div>
    );
  };

  // Vault sits in nav-config's BOTTOM_NAV (the rail's bottom group), the other three in NAV.
  const barLinks = PRIMARY_IDS.map((id) => [...NAV, ...BOTTOM_NAV].find((node): node is NavLink => node.id === id && !node.heading)).filter((node): node is NavLink => Boolean(node) && (!member || memberCanOpen(node!.route)));

  return (
    <>
      {/* Laptops: the rail starts level with the top of the page panel and stays in view while the page scrolls. */}
      <aside className="sticky top-4 z-40 mt-4 hidden shrink-0 self-start ps-4 md:block">
        {renderPanel(true)}
        {tip && (
          <span role="tooltip" style={{ left: tip.x, top: tip.y }} className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-fg px-3 py-1.5 text-xs font-semibold text-[var(--bg)] shadow-md">{tip.label}</span>
        )}
      </aside>

      {/* Phone: the capsule (theme/sarvix.css floats it as a pill), on the four primary pages only; modules, Account and
          Settings are full screen. */}
      {onPrimary && (
        <nav
          data-phone-bar
          aria-label="Quick navigation"
          className="fixed inset-x-0 bottom-0 z-[45] flex bg-[var(--nav-bg)] pb-[env(safe-area-inset-bottom)] shadow-sm md:hidden"
        >
          {barLinks.map((node) => (
            <BarItem key={node.id} href={node.route} icon={node.icon} label={PRIMARY_LABEL[node.id] ?? node.label} active={!drawerOpen && !menuOpen && isRouteActive(node.route, pathname)} />
          ))}
          <BarItem icon="menu" label="Menu" active={menuOpen} onClick={() => { if (drawerOpen) closeDrawer(); if (menuOpen) closeMenu(); else openMenu(); }} expanded={menuOpen} />
        </nav>
      )}

      <AnimatePresence>{menuOpen && <MenuGrid key="menu" role={role} onClose={closeMenu} onNavigate={() => { pushed.current = false; setMenuOpen(false); }} />}</AnimatePresence>

      <AnimatePresence>
        {drawerOpen && (
          <div className="md:hidden">
            <motion.div
              key="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeDrawer}
              className="fixed inset-0 z-40 bg-black/40"
            />
            <motion.aside
              key="drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: isRtl() ? "105%" : "-105%" }} // from the leading edge
              animate={{ x: 0 }}
              exit={{ x: isRtl() ? "105%" : "-105%", transition: reduced ? { duration: 0 } : { duration: (DUR.drawer * 0.7) / 1000, ease: EASE_OUT } }}
              transition={reduced ? { duration: 0 } : { duration: DUR.drawer / 1000, ease: EASE_OUT }}
              // A swipe left closes it (mostly sideways, so scrolling the list doesn't).
              onTouchStart={(event) => { const t = event.touches[0]; drawerSwipe.current = t ? { x: fromLeading(t.clientX), y: t.clientY } : null; }}
              onTouchEnd={(event) => { const t = event.changedTouches[0], from = drawerSwipe.current; drawerSwipe.current = null; if (from && t && swipeCloses(fromLeading(t.clientX) - from.x, t.clientY - from.y)) closeDrawer(); }}
              className="fixed bottom-0 start-0 top-0 z-50 w-[min(300px,calc(100vw-3rem))]"
            >
              <ShortcutsDrawer buddy={<Buddy initial={buddyOutfit} />} member={member} name={displayName} roleLabel={roleLabel} closeRef={drawerCloseRef} onClose={closeDrawer} onNavigate={() => { pushed.current = false; setDrawerOpen(false); }} onSignOut={() => signOutAndClear()}
                avatar={avatarUrl && !avatarFailed ? <FramedPhoto url={avatarUrl} onError={() => setAvatarFailed(true)} className="h-12 w-12 rounded-full" />
                  : <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-container text-lg font-semibold text-on-container">{initial}</div>} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

// A sidebar link: on laptops a 42px circle in the rail (18px icon, the To-Do count as a badge); in the phone drawer Sarvix's
// pill row (24px icon, 16px label).
function NavLeaf({ node, pillId, rail, replace = false, iconsOnly = false, active, count, labelIn = false, ...tip }: { node: NavLink; pillId: string; rail: boolean; replace?: boolean; iconsOnly?: boolean; active: boolean; count: number | null; labelIn?: boolean } & Partial<Record<"onMouseEnter" | "onMouseLeave" | "onFocus" | "onBlur", (event: never) => void>>) {
  return (
    <Link
      href={node.route}
      replace={replace}
      data-nav-item
      aria-current={active ? "page" : undefined}
      onClick={node.route === "/dashboard" ? () => window.dispatchEvent(new Event("mood:replay")) : undefined}
      {...(tip as object)}
      className={clsx(
        "mi-host group relative flex items-center",
        rail ? "h-[42px] w-full gap-3 rounded-full px-3 text-sm" : "gap-[15px] rounded-full px-5 py-2.5 text-base",
        active ? "font-bold text-sb-active-fg" : "font-medium text-sb hover:bg-sb-hover"
      )}
    >
      {active && <Pill id={pillId} />}
      <SidebarIcon name={node.icon} size={rail ? 18 : 24} className={clsx("relative", active ? "text-sb-active-fg" : "text-sb-icon")} />
      {/* In the rail the name is for screen readers only: no layout classes, so the icon stays centred. */}
      {labelIn && !iconsOnly ? <motion.span {...LABEL_IN} title={node.label} className="relative min-w-0 flex-1 truncate whitespace-nowrap">{node.label}</motion.span>
        : <span className={iconsOnly ? "sr-only" : "relative min-w-0 flex-1 truncate whitespace-nowrap"}>{node.label}</span>}
      {count !== null && (iconsOnly ? (
        <span aria-label={`${count} due`} className="absolute start-[26px] top-0 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold tabular-nums text-on-accent">{count > 99 ? "99+" : count}</span>
      ) : (
        <span aria-label={`${count} due`} className={clsx("relative grid h-5 min-w-[22px] place-items-center rounded-full px-1.5 text-[11px] font-bold", active ? "bg-sb-active-fg/20 text-sb-active-fg" : "bg-surface-muted text-muted")}>{count}</span>
      ))}
    </Link>
  );
}

// One destination in the phone navigation bar: a 64×32 pill behind the icon when selected, the label below.
function BarItem({ href, icon, label, active, onClick, expanded }: { href?: string; icon: IconName; label: string; active: boolean; onClick?: () => void; expanded?: boolean }) {
  const body = (
    <>
      <span className={clsx("grid h-8 w-14 place-items-center rounded-full transition-colors duration-200", active && "bg-[var(--nav-indicator)] text-on-container")}>
        {onClick ? <MuseMark open={!!expanded} /> : <AppIcon name={icon} size={24} />}
      </span>
      <span className={clsx("max-w-full truncate text-[12px]", active && "font-bold")}>{label}</span>
    </>
  );
  const className = "flex h-20 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-fg";
  return href ? (
    <Link href={href} aria-current={active ? "page" : undefined} className={className}>{body}</Link>
  ) : (
    <button type="button" onClick={onClick} aria-expanded={expanded} aria-label={expanded ? "Close the menu" : "Menu: more modules"} className={className}>{body}</button>
  );
}

// The Menu mark: four small shapes, a diamond, a triangle, a circle and a square, in a 2 by 2 grid (Muse style). While
// the grid is open it turns into a close mark (O17); the button's label says which it does.
function MuseMark({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
      <g className={clsx("sx-morph", open && "sx-morph-out")}>
        <path d="M7 2.5 11 6.5 7 10.5 3 6.5Z" />
        <path d="M17 3 21 10H13Z" />
        <circle cx="7" cy="17" r="3.6" />
        <rect x="13.4" y="13.4" width="7.2" height="7.2" rx="1.2" />
      </g>
      <g className={clsx("sx-morph", !open && "sx-morph-out")} strokeWidth={2.2} strokeLinecap="round"><path d="M6 6 18 18M18 6 6 18" /></g>
    </svg>
  );
}
