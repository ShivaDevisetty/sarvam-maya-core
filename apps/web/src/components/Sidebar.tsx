"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MEMBER_HOME, memberCanOpen } from "@/lib/admins";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { BOTTOM_NAV, MEMBER_BOTTOM_NAV, NAV, type NavNode } from "./sidebar/nav-config";
import { navFromLayout, type NavLayout } from "./sidebar/navLayout";
import { SidebarIcon } from "./icons/SidebarIcon";
import { AppIcon } from "./icons/AppIcon";
import type { IconName } from "./icons/iconRegistry";
import { Buddy } from "@/components/buddy/Buddy";
import { SidebarClock } from "@/components/sidebar/SidebarClock";

interface SidebarProps {
  role: "ADMIN" | "MEMBER";
  userName?: string | null;
  avatarUrl?: string | null; // User.profilePhotoUrl; the initial shows when there is none
  brandUrl?: string | null; // User.brandPhotoUrl: the top badge; the letter P shows when there is none
  buddyOutfit?: string | null; // User.buddyOutfit: the buddy's chosen outfit (null = automatic)
  navLayout?: NavLayout | null; // User.preferences.sidebar: this account's groups (null = nav-config's)
}

const STORAGE_KEY = "sidebar-collapsed";
const EXPANDED_WIDTH = 280;
const COLLAPSED_WIDTH = 70; // Cashew's folded sidebar
const PILL_MOVE = { duration: 0.25, ease: [0.33, 1, 0.68, 1] } as const; // ease-out, like Cashew's 250 ms switch
// Phone navigation bar, like Cashew's Home · Transactions · Budgets · More. More opens the full list.
const PHONE_BAR = ["dashboard", "expenses", "budget"];

type NavLink = Extract<NavNode, { route: string }>;
interface Flyout { label: string; top: number; left: number }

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

// Selected item: Cashew's secondaryContainer pill, which glides to the new item.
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

export function Sidebar({ role, userName, avatarUrl, brandUrl, buddyOutfit = null, navLayout = null }: SidebarProps) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [flyout, setFlyout] = useState<Flyout | null>(null);
  const asideRef = useRef<HTMLElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const flyoutTrigger = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

  // Admins see every item, in this account's groups; a member sees their pages. The filter applies the search box.
  const member = role === "MEMBER";
  const memberNav = (nodes: NavNode[]) => nodes.filter((node, i) => {
    if (!member) return true;
    if (!node.heading) return memberCanOpen(node.route);
    const nextHeading = nodes.findIndex((other, j) => j > i && other.heading);
    return nodes.slice(i + 1, nextHeading < 0 ? undefined : nextHeading).some((other) => !other.heading && memberCanOpen(other.route));
  });
  const nav = useMemo(() => filterNav(memberNav(navFromLayout(navLayout)), query), [navLayout, query, member]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const [brandFailed, setBrandFailed] = useState(false);
  useEffect(() => setBrandFailed(false), [brandUrl]);
  const searchKey = search.toString();

  useEffect(() => {
    try { setCollapsed(localStorage.getItem(STORAGE_KEY) === "1"); } catch { /* storage unavailable */ }
    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Close the drawer and any flyout after navigating.
  useEffect(() => {
    setDrawerOpen(false);
    setFlyout(null);
  }, [pathname, searchKey]);

  useEffect(() => {
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setDrawerOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    setFlyout(null);
    try { localStorage.setItem(STORAGE_KEY, next ? "1" : "0"); } catch { /* storage unavailable */ }
  };

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setFlyout(null), 120);
  };

  // Folded sidebar: hovering or focusing an icon shows its name beside it.
  const openFlyout = (label: string, element: HTMLElement) => {
    cancelClose();
    flyoutTrigger.current = element;
    const rowTop = element.getBoundingClientRect().top;
    const panelRight = asideRef.current?.getBoundingClientRect().right ?? 0;
    setFlyout({ label, top: Math.max(8, Math.min(rowTop + 10, window.innerHeight - 42)), left: panelRight + 12 });
  };

  const renderPanel = (isCollapsed: boolean, isDrawer: boolean) => {
    const idPrefix = isDrawer ? "drawer" : "rail";
    const pillId = `sb-pill-${idPrefix}`;
    const hoverProps = (label: string) =>
      isCollapsed
        ? {
            onMouseEnter: (event: React.MouseEvent<HTMLElement>) => openFlyout(label, event.currentTarget),
            onFocus: (event: React.FocusEvent<HTMLElement>) => openFlyout(label, event.currentTarget),
            onMouseLeave: scheduleClose,
            onBlur: scheduleClose,
          }
        : {};

    const renderNode = (node: NavNode) =>
      node.heading ? (
        // A section heading; folded, it becomes a short divider.
        isCollapsed ? (
          <li key={node.id} aria-hidden className="mx-4 my-2 h-[3px] rounded-full bg-sb-line" />
        ) : (
          <li key={node.id} className="px-5 pb-1 pt-4 text-sm font-semibold text-sb-muted">
            {node.label}
          </li>
        )
      ) : (
        <li key={node.id}>
          <NavLeaf
            node={node}
            pillId={pillId}
            active={isRouteActive(node.route, pathname)}
            collapsed={isCollapsed}
            hoverProps={hoverProps(node.label)}
          />
        </li>
      );

    return (
      <div className={clsx("sb-glass flex h-full flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-sb", isDrawer && "rounded-r-[16px] border-r-0")}>
        {/* The brand picture at the top; Cashew's clock and date in the open sidebar when there is none */}
        <div className={clsx("relative flex items-center", isCollapsed ? "justify-center px-2 pb-2 pt-5" : "px-3 pb-1 pt-4")}>
          {isCollapsed ? (
            brandUrl && !brandFailed ? (
              <FramedPhoto url={brandUrl} onError={() => setBrandFailed(true)} className="h-10 w-10 shrink-0 rounded-full" />
            ) : (
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-container text-sm font-bold text-on-container">P</div>
            )
          ) : brandUrl && !brandFailed ? (
            <div className="flex min-w-0 flex-1 justify-center py-2">
              <FramedPhoto url={brandUrl} onError={() => setBrandFailed(true)} className="h-20 w-20 shrink-0 rounded-full" />
            </div>
          ) : (
            <div className="min-w-0 flex-1"><SidebarClock /></div>
          )}
          {isDrawer && (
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
        <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col" onKeyDown={handleNavKeys}>
          {!isCollapsed ? (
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
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("palette:open"))}
                title="Command Palette (⌘K)"
                className="hidden rounded-full bg-container px-2.5 py-1 text-xs font-semibold text-on-container sm:inline-flex"
              >
                ⌘K
              </button>
            </div>
          ) : (
            <div className="mx-auto mt-2">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("palette:open"))}
                title="Command Palette (⌘K)"
                aria-label="Open Command Palette"
                className="grid h-12 w-12 place-items-center rounded-full text-sb-icon hover:bg-sb-hover"
              >
                <AppIcon name="search" size={24} />
              </button>
            </div>
          )}

          <ul className="mt-2 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-1.5 pb-2 [scrollbar-width:none]">
            {nav.map(renderNode)}
            {nav.length === 0 && !isCollapsed && (
              <li className="px-5 py-2 text-sm text-sb-muted">No matching modules</li>
            )}
          </ul>

          <div className="mx-4 h-[3px] rounded-full bg-sb-line" />

          {/* Vault, Settings and Sign out */}
          <ul className="flex flex-col gap-0.5 px-1.5 py-2">
            {(member ? MEMBER_BOTTOM_NAV : BOTTOM_NAV).map(renderNode)}
            <li>
              <button
                type="button"
                data-nav-item
                onClick={() => signOut({ callbackUrl: "/login" })}
                className={clsx(
                  "relative flex w-full items-center rounded-full text-sb hover:bg-danger/10 hover:text-sb-danger",
                  isCollapsed ? "h-12 justify-center" : "gap-[15px] px-5 py-2.5 text-base"
                )}
                {...hoverProps("Sign out")}
              >
                <AppIcon name="logout" size={24} className="shrink-0 text-sb-danger" />
                {!isCollapsed && <span className="truncate whitespace-nowrap">Sign out</span>}
              </button>
            </li>
          </ul>
        </nav>

        <div className="mx-4 h-[3px] rounded-full bg-sb-line" />

        {/* Profile and buddy */}
        <div className={clsx("flex items-center px-4 py-3 transition-[gap,padding]", isCollapsed ? "justify-center" : "gap-3")}>
          {avatarUrl && !avatarFailed ? (
            <FramedPhoto url={avatarUrl} onError={() => setAvatarFailed(true)} className="h-9 w-9 rounded-full" />
          ) : (
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-container text-sm font-bold text-on-container">
              {initial}
            </div>
          )}
          <div className={clsx("min-w-0 flex-1", isCollapsed && "hidden")}>
            <p className="truncate text-sm font-semibold text-sb">{displayName}</p>
            <p className="truncate text-xs text-sb-muted">{roleLabel}</p>
          </div>
          {!isCollapsed && <Buddy initial={buddyOutfit} />}
        </div>
      </div>
    );
  };

  const barLinks = PHONE_BAR.map((id) => NAV.find((node): node is NavLink => node.id === id && !node.heading)).filter((node): node is NavLink => Boolean(node) && (!member || memberCanOpen(node!.route)));
  const onBarPage = barLinks.some((node) => isRouteActive(node.route, pathname));

  return (
    <>
      <motion.aside
        ref={asideRef}
        initial={false}
        animate={{ width: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH }}
        transition={{ duration: animate ? 0.28 : 0, ease: [0.33, 1, 0.68, 1] }}
        className="sticky top-0 z-40 hidden h-dvh shrink-0 self-start md:block"
      >
        {renderPanel(collapsed, false)}

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="absolute -right-4 top-6 z-10 grid h-8 w-8 place-items-center rounded-full bg-surface text-fg shadow-sm"
        >
          <AppIcon name="arrow-left" size={18} className={clsx("transition-transform duration-300", collapsed && "rotate-180")} />
        </button>
      </motion.aside>

      {/* Folded sidebar: the item's name in a Material tooltip */}
      {collapsed && flyout && (
        <div
          ref={flyoutRef}
          style={{ top: flyout.top, left: flyout.left }}
          className="pointer-events-none fixed z-50 hidden md:flex"
        >
          <span className="rounded-lg bg-fg px-3 py-1.5 text-sm font-medium text-[var(--bg)] shadow-md">{flyout.label}</span>
        </div>
      )}

      {/* Phone: Cashew's navigation bar */}
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex bg-[var(--nav-bg)] pb-[env(safe-area-inset-bottom)] shadow-sm md:hidden"
      >
        {barLinks.map((node) => (
          <BarItem key={node.id} href={node.route} icon={node.icon} label={node.label} active={!drawerOpen && isRouteActive(node.route, pathname)} />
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
              {renderPanel(false, true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

interface HoverProps {
  onMouseEnter?: (event: React.MouseEvent<HTMLElement>) => void;
  onMouseLeave?: () => void;
  onFocus?: (event: React.FocusEvent<HTMLElement>) => void;
  onBlur?: () => void;
}

// A sidebar link: Cashew's pill row (24px icon, 16px label); folded, the icon alone.
function NavLeaf({
  node,
  pillId,
  active,
  collapsed,
  hoverProps,
}: {
  node: NavLink;
  pillId: string;
  active: boolean;
  collapsed: boolean;
  hoverProps: HoverProps;
}) {
  return (
    <Link
      href={node.route}
      data-nav-item
      aria-current={active ? "page" : undefined}
      onClick={node.route === "/dashboard" ? () => window.dispatchEvent(new Event("mood:replay")) : undefined}
      className={clsx(
        "mi-host group relative flex items-center rounded-full",
        collapsed ? "h-12 justify-center" : "gap-[15px] px-5 py-2.5 text-base",
        active ? "font-semibold text-sb-active-fg" : "text-sb hover:bg-sb-hover"
      )}
      {...hoverProps}
    >
      {active && <Pill id={pillId} />}
      <SidebarIcon name={node.icon} size={24} className={clsx("relative", active ? "text-sb-active-fg" : "text-sb-icon")} />
      {!collapsed && <span className="relative truncate whitespace-nowrap">{node.label}</span>}
    </Link>
  );
}

// One destination in the phone navigation bar: a 64×32 pill behind the icon when selected, the label below.
function BarItem({ href, icon, label, active, onClick, expanded }: { href?: string; icon: IconName; label: string; active: boolean; onClick?: () => void; expanded?: boolean }) {
  const body = (
    <>
      <span className={clsx("grid h-8 w-16 place-items-center rounded-full transition-colors duration-200", active && "bg-[var(--nav-indicator)] text-on-container")}>
        <AppIcon name={icon} size={24} />
      </span>
      <span className={clsx("text-[13px]", active && "font-bold")}>{label}</span>
    </>
  );
  const className = "flex h-20 flex-1 flex-col items-center justify-center gap-1 text-fg";
  return href ? (
    <Link href={href} aria-current={active ? "page" : undefined} className={className}>{body}</Link>
  ) : (
    <button type="button" onClick={onClick} aria-expanded={expanded} aria-label="More modules" className={className}>{body}</button>
  );
}
