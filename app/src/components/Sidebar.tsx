"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, LogOut, Menu, Search, X } from "lucide-react";
import clsx from "clsx";
import { BOTTOM_NAV, NAV, type NavNode } from "./sidebar/nav-config";
import { SidebarIcon } from "./icons/SidebarIcon";
import { Buddy } from "@/components/buddy/Buddy";

interface SidebarProps {
  role: "ADMIN";
  userName?: string | null;
  avatarUrl?: string | null; // User.profilePhotoUrl; the initial shows when there is none
  brandUrl?: string | null; // User.brandPhotoUrl: the top badge; the letter P shows when there is none
  buddyOutfit?: string | null; // User.buddyOutfit: the buddy's chosen outfit (null = automatic)
}

const STORAGE_KEY = "sidebar-collapsed";
const EXPANDED_WIDTH = 276;
const COLLAPSED_WIDTH = 72; // Sleek macOS Sequoia vertical outline-icon rail
const PILL_SPRING = { type: "spring", stiffness: 440, damping: 32, mass: 0.85 } as const;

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

// Selected-item highlight: macOS Sequoia Orange active state pill with soft glow
function Pill({ id }: { id: string }) {
  return (
    <motion.span
      layoutId={id}
      aria-hidden
      transition={PILL_SPRING}
      className="sb-pill pointer-events-none absolute inset-0 rounded-2xl"
    />
  );
}

export function Sidebar({ role, userName, avatarUrl, brandUrl, buddyOutfit = null }: SidebarProps) {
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

  // Both accounts are full admins, so every item shows; the filter only applies the search box.
  const nav = useMemo(() => filterNav(NAV, query), [query]);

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

  // Folded vertical outline-icon rail: hovering or focusing an icon shows its name beside it via Liquid Glass
  const openFlyout = (label: string, element: HTMLElement) => {
    cancelClose();
    flyoutTrigger.current = element;
    const rowTop = element.getBoundingClientRect().top;
    const panelRight = asideRef.current?.getBoundingClientRect().right ?? 0;
    setFlyout({ label, top: Math.max(8, Math.min(rowTop + 7, window.innerHeight - 42)), left: panelRight + 12 });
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
        // A section heading; folded in rail mode, it becomes a delicate hairline divider.
        isCollapsed ? (
          <li key={node.id} aria-hidden className="mx-3.5 my-2 border-t border-sb-line/60" />
        ) : (
          <li key={node.id} className="px-4 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-sb-dim">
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
      <div className="sb-glass flex h-full flex-col overflow-hidden rounded-[30px] text-sb transition-all duration-300">
        {/* macOS Traffic Lights Header */}
        <div className={clsx("flex items-center px-4 pt-3.5 pb-2 transition-all", isCollapsed ? "justify-center" : "justify-between")}>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56] border border-[#e0443e] shadow-sm inline-block" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e] border border-[#dea123] shadow-sm inline-block" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27c93f] border border-[#1aab29] shadow-sm inline-block" />
          </div>
          {!isCollapsed && (
            <span className="text-[10px] font-mono tracking-wider text-sb-dim uppercase font-semibold">
              Pi 5 · Sequoia
            </span>
          )}
          {isDrawer && (
            <button
              ref={drawerCloseRef}
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
              className="grid h-7 w-7 place-items-center rounded-full text-sb-muted hover:bg-sb-hover hover:text-sb transition"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* User Identity / Brand Banner */}
        <div className={clsx("flex items-center transition-[gap,padding]", isCollapsed ? "justify-center px-2 py-3" : "gap-3 px-4 py-3")}>
          {brandUrl && !brandFailed ? (
            <span className="shrink-0 rounded-full p-[2px] ring-1 ring-orange-500/40 shadow-sm" style={{ background: "rgba(255, 149, 0, 0.15)" }}>
              <FramedPhoto url={brandUrl} onError={() => setBrandFailed(true)} className={clsx("rounded-full transition-[width,height]", isCollapsed ? "h-8 w-8" : "h-10 w-10")} />
            </span>
          ) : (
            <div
              className={clsx(
                "grid shrink-0 place-items-center rounded-full font-bold text-white shadow-sm ring-1 ring-orange-500/35 transition-[width,height]",
                isCollapsed ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm"
              )}
              style={{ background: "linear-gradient(135deg, #ff9500 0%, #e06d00 100%)" }}
            >
              P
            </div>
          )}
          {!isCollapsed && (
            <div className="min-w-0 flex-1 truncate">
              <p className="truncate text-xs font-semibold tracking-tight text-sb">Personal Dashboard</p>
              <p className="truncate text-[10px] text-sb-muted">Raspberry Pi 5 Hub</p>
            </div>
          )}
        </div>

        <div className="mx-3.5 border-t border-sb-line/60" />

        {/* Navigation Section */}
        <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col" onKeyDown={handleNavKeys}>
          {!isCollapsed ? (
            <div className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-sb-line bg-sb-input px-3 py-1.5 focus-within:border-orange-500/50 transition">
              <div className="flex flex-1 items-center gap-2">
                <Search size={14} className="shrink-0 text-sb-muted" />
                <input
                  data-nav-item
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter modules..."
                  aria-label="Filter modules"
                  className="w-full bg-transparent text-xs text-sb outline-none placeholder:text-sb-dim"
                />
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("palette:open"))}
                title="Command Palette (⌘K)"
                className="hidden sm:inline-flex items-center rounded-md border border-sb-line bg-sb-hover px-1.5 py-0.5 text-[9px] font-mono text-sb-muted hover:text-orange-500"
              >
                ⌘K
              </button>
            </div>
          ) : (
            <div className="mx-auto mt-2.5">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("palette:open"))}
                title="Command Palette (⌘K)"
                aria-label="Open Command Palette"
                className="grid h-10 w-10 place-items-center rounded-2xl text-sb-muted hover:bg-sb-hover hover:text-orange-500 transition-colors"
              >
                <Search size={16} />
              </button>
            </div>
          )}

          {/* Vertical Outline-Icon Rail list */}
          <ul className="mt-2 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-2.5 pb-2 [scrollbar-width:none]">
            {nav.map(renderNode)}
            {nav.length === 0 && !isCollapsed && (
              <li className="px-3 py-2 text-xs text-sb-muted">No matching modules</li>
            )}
          </ul>

          <div className="mx-3.5 border-t border-sb-line/60" />

          {/* Bottom Settings, Vault & Sign Out */}
          <ul className="flex flex-col gap-0.5 px-2.5 py-2">
            {BOTTOM_NAV.map(renderNode)}
            <li>
              <button
                type="button"
                data-nav-item
                onClick={() => signOut({ callbackUrl: "/login" })}
                className={clsx(
                  "relative flex w-full items-center rounded-2xl text-xs font-medium text-sb hover:bg-danger/10 hover:text-danger transition",
                  isCollapsed ? "h-10 w-10 justify-center mx-auto" : "gap-3 px-3 py-2"
                )}
                {...hoverProps("Sign out")}
              >
                <LogOut size={16} className="shrink-0 text-danger/80" />
                <span className={clsx("truncate whitespace-nowrap transition-opacity", isCollapsed && "opacity-0")}>
                  Sign out
                </span>
              </button>
            </li>
          </ul>
        </nav>

        <div className="mx-3.5 border-t border-sb-line/60" />

        {/* Footer: User profile info + buddy */}
        <div className={clsx("flex items-center px-3.5 py-3 transition-[gap,padding]", isCollapsed ? "justify-center" : "gap-3")}>
          {avatarUrl && !avatarFailed ? (
            <FramedPhoto url={avatarUrl} onError={() => setAvatarFailed(true)} className="h-8 w-8 rounded-full ring-1 ring-sb-line" />
          ) : (
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sb-hover text-xs font-bold text-sb">
              {initial}
            </div>
          )}
          <div className={clsx("min-w-0 flex-1 transition-opacity", isCollapsed && "hidden")}>
            <p className="truncate text-xs font-semibold text-sb">{displayName}</p>
            <p className="truncate text-[10px] text-sb-muted">{roleLabel}</p>
          </div>
          {!isCollapsed && <Buddy initial={buddyOutfit} />}
        </div>
      </div>
    );
  };

  return (
    <>
      <motion.aside
        ref={asideRef}
        initial={false}
        animate={{ width: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH }}
        transition={{ duration: animate ? 0.28 : 0, ease: [0.16, 1, 0.3, 1] }}
        className="sticky top-4 m-3.5 hidden h-[calc(100dvh-1.75rem)] shrink-0 self-start md:block z-30"
      >
        {renderPanel(collapsed, false)}

        {/* Collapse toggle rail trigger */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar rail" : "Collapse to outline icon rail"}
          aria-expanded={!collapsed}
          className="absolute -right-3 top-[26px] z-10 grid h-6 w-6 place-items-center rounded-full border border-sb-line bg-surface text-fg shadow-md hover:scale-105 transition-transform"
        >
          <ChevronLeft size={13} className={clsx("transition-transform duration-300", collapsed && "rotate-180")} />
        </button>
      </motion.aside>

      {/* Floating Hover Tooltip: Uses Liquid Glass strictly for floating layers */}
      {collapsed && flyout && (
        <div
          ref={flyoutRef}
          style={{ top: flyout.top, left: flyout.left }}
          className="fixed z-50 hidden flex-col items-start gap-1.5 md:flex pointer-events-none"
        >
          <span
            className="liquid-glass rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-2xl flex items-center gap-2 border border-white/20"
            style={{
              boxShadow: "0 10px 30px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.25)",
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff9500] shadow-[0_0_8px_#ff9500]" />
            {flyout.label}
          </span>
        </div>
      )}

      {/* Mobile Drawer Trigger: Floating Liquid Glass Button */}
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        aria-label="Open menu"
        aria-expanded={drawerOpen}
        className="liquid-glass-sb fixed bottom-4 right-4 z-40 grid h-12 w-12 place-items-center rounded-full text-sb shadow-2xl md:hidden"
      >
        <Menu size={20} />
      </button>

      <AnimatePresence>
        {drawerOpen && (
          <div className="md:hidden">
            <motion.div
              key="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-md"
            />
            <motion.aside
              key="drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: "-110%" }}
              animate={{ x: 0 }}
              exit={{ x: "-110%" }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="fixed bottom-3 left-3 top-3 z-50 w-[min(290px,calc(100vw-1.5rem))]"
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

// Outline-Icon Rail Node: High-contrast Orange Active State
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
        "mi-host group relative flex items-center rounded-2xl transition-all duration-150",
        collapsed
          ? "h-10 w-10 justify-center mx-auto"
          : "gap-3 px-3 py-2 text-xs font-medium",
        active
          ? "text-[#ff9500] font-semibold dark:text-[#ff9f0a]"
          : "text-sb-muted hover:text-sb hover:bg-sb-hover"
      )}
      {...hoverProps}
    >
      {active && <Pill id={pillId} />}
      {active && (
        <span
          aria-hidden
          className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#ff9500] shadow-[0_0_10px_#ff9500]"
        />
      )}
      <SidebarIcon
        name={node.icon}
        size={17}
        className={clsx(
          "relative transition-colors duration-200",
          active ? "text-[#ff9500] dark:text-[#ff9f0a]" : "text-sb-muted group-hover:text-sb"
        )}
      />
      {!collapsed && (
        <span className="relative truncate whitespace-nowrap text-xs">
          {node.label}
        </span>
      )}
    </Link>
  );
}
