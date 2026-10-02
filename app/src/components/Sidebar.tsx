"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, Menu, Search, X } from "lucide-react";
import clsx from "clsx";
import { BOTTOM_NAV, NAV, type ModuleKey, type NavNode } from "./sidebar/nav-config";
import { AppIcon } from "./icons/AppIcon";
import { Buddy } from "@/components/buddy/Buddy";

interface SidebarProps {
  role: "ADMIN" | "USER";
  // For USER role: which modules they're allowed to even see in the nav.
  // Admin ignores this entirely and sees everything.
  allowedModules?: ModuleKey[];
  userName?: string | null;
  avatarUrl?: string | null; // User.profilePhotoUrl; the initial shows when there is none
  brandUrl?: string | null; // User.brandPhotoUrl: the top badge; the letter P shows when there is none
  buddyOutfit?: string | null; // User.buddyOutfit: the buddy's chosen outfit (null = automatic)
}

const STORAGE_KEY = "sidebar-collapsed";
const EXPANDED_WIDTH = 288;
const COLLAPSED_WIDTH = 76;
const ACCENT = "var(--sb-active-bg)"; // sidebar colours come only from the --sb-* palette tokens
const PILL_SPRING = { type: "spring", stiffness: 420, damping: 34, mass: 0.9 } as const;

interface Flyout { node: NavNode; top: number; left: number; focusFirst: boolean }

// A route may carry a query (e.g. "/settings?section=data"). Every query param in the route must
// match the current URL; a missing param still matches when the node is the default one.
function isRouteActive(route: string, pathname: string, search: URLSearchParams, defaultActive = false) {
  const [path, query = ""] = route.split("?");
  if (pathname !== path && !pathname.startsWith(`${path}/`)) return false;
  return Array.from(new URLSearchParams(query).entries()).every(([key, value]) => {
    const current = search.get(key);
    return current === value || (current === null && defaultActive);
  });
}

function isNodeActive(node: NavNode, pathname: string, search: URLSearchParams): boolean {
  if (node.soon) return false;
  if (node.route) return isRouteActive(node.route, pathname, search, node.defaultActive);
  return !!node.children?.some((child) => isNodeActive(child, pathname, search));
}

function SoonBadge() {
  return <span className="shrink-0 rounded-full border border-sb-line bg-sb-hover px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-sb-muted">Soon</span>;
}

// Keeps only visible items that match the search. A group is kept only if it has at least one
// remaining child; a group-name match keeps all of that group's visible children.
function filterNav(nodes: NavNode[], canSee: (node: NavNode) => boolean, query: string): NavNode[] {
  const q = query.trim().toLowerCase();
  const matches = (label: string) => !q || label.toLowerCase().includes(q);
  const result: NavNode[] = [];
  for (const node of nodes) {
    if (node.children) {
      const groupMatches = matches(node.label);
      const children = node.children.filter((child) => canSee(child) && (groupMatches || matches(child.label)));
      if (children.length) result.push({ ...node, children });
    } else if (canSee(node) && matches(node.label)) {
      result.push(node);
    }
  }
  return result;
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

// The selected-item highlight: a soft raised pill (.sb-pill). All panels share one layoutId per panel, so the pill
// slides from the previous active item to the new one.
function Pill({ id }: { id: string }) {
  return <motion.span layoutId={id} aria-hidden transition={PILL_SPRING} className="sb-pill pointer-events-none absolute inset-0 rounded-2xl" />;
}

export function Sidebar({ role, allowedModules = [], userName, avatarUrl, brandUrl, buddyOutfit = null }: SidebarProps) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [flyout, setFlyout] = useState<Flyout | null>(null);
  const asideRef = useRef<HTMLElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const flyoutTrigger = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

  // Admins (both current accounts) see everything. A non-admin would see an item only if one of its modules is
  // enabled (allowedModules comes from ModulePermission rows); admin-only items never show for them.
  const canSee = (node: NavNode) => {
    if (role === "ADMIN") return true;
    if (node.adminOnly) return false;
    const keys = node.permissionKey === undefined ? [] : Array.isArray(node.permissionKey) ? node.permissionKey : [node.permissionKey];
    return keys.some((key) => allowedModules.includes(key));
  };

  const nav = useMemo(() => filterNav(NAV, canSee, query), [role, allowedModules, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const bottomNav = useMemo(() => filterNav(BOTTOM_NAV, canSee, ""), [role, allowedModules]); // eslint-disable-line react-hooks/exhaustive-deps

  const displayName = userName?.trim() || (role === "ADMIN" ? "Admin" : "User");
  const roleLabel = role === "ADMIN" ? "Administrator" : "User";
  const initial = displayName.charAt(0).toUpperCase();
  // A profile photo that was deleted from Files falls back to the initial.
  const [avatarFailed, setAvatarFailed] = useState(false);
  useEffect(() => setAvatarFailed(false), [avatarUrl]);
  const [brandFailed, setBrandFailed] = useState(false);
  useEffect(() => setBrandFailed(false), [brandUrl]);
  const searchKey = search.toString();

  useEffect(() => {
    try { setCollapsed(localStorage.getItem(STORAGE_KEY) === "1"); } catch { /* storage unavailable */ }
    // Turn width animation on only after the stored state has been applied, so a saved
    // collapsed state doesn't visibly animate on load.
    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Auto-expand the group containing the current page.
  useEffect(() => {
    const params = new URLSearchParams(searchKey);
    const group = [...NAV, ...BOTTOM_NAV].find((node) => node.children && isNodeActive(node, pathname, params));
    if (group) setOpenGroups((prev) => (prev.has(group.id) ? prev : new Set(prev).add(group.id)));
  }, [pathname, searchKey]);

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

  useEffect(() => {
    if (flyout?.focusFirst) flyoutRef.current?.querySelector<HTMLElement>("a")?.focus();
  }, [flyout]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    setFlyout(null);
    try { localStorage.setItem(STORAGE_KEY, next ? "1" : "0"); } catch { /* storage unavailable */ }
  };

  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setFlyout(null), 120);
  };
  const openFlyout = (node: NavNode, element: HTMLElement, focusFirst = false) => {
    cancelClose();
    flyoutTrigger.current = element;
    const rowTop = element.getBoundingClientRect().top;
    const panelRight = asideRef.current?.getBoundingClientRect().right ?? 0;
    const estimatedHeight = 34 + (node.children ? 20 + node.children.length * 42 : 0);
    const top = Math.max(8, Math.min(rowTop + 9, window.innerHeight - estimatedHeight - 8));
    setFlyout({ node, top, left: panelRight + 10, focusFirst });
  };

  const renderPanel = (isCollapsed: boolean, isDrawer: boolean) => {
    const idPrefix = isDrawer ? "drawer" : "rail";
    const pillId = `sb-pill-${idPrefix}`;
    const hoverProps = (node: NavNode) =>
      isCollapsed
        ? {
            onMouseEnter: (event: React.MouseEvent<HTMLElement>) => openFlyout(node, event.currentTarget),
            onFocus: (event: React.FocusEvent<HTMLElement>) => openFlyout(node, event.currentTarget),
            onMouseLeave: scheduleClose,
            onBlur: scheduleClose,
          }
        : {};

    const renderNode = (node: NavNode) => (
      <li key={node.id}>
        {node.children ? (
          <NavGroup
            node={node}
            idPrefix={idPrefix}
            pillId={pillId}
            pathname={pathname}
            search={search}
            collapsed={isCollapsed}
            open={query.trim() !== "" || openGroups.has(node.id)}
            onToggle={() => toggleGroup(node.id)}
            onOpenFlyout={(element) => openFlyout(node, element, true)}
            hoverProps={hoverProps(node)}
          />
        ) : (
          <NavLeaf node={node} pillId={pillId} active={isRouteActive(node.route!, pathname, search, node.defaultActive)} collapsed={isCollapsed} hoverProps={hoverProps(node)} />
        )}
      </li>
    );

    return (
      <div className="sb-glass flex h-full flex-col overflow-hidden rounded-[32px] text-sb">
        {/* Header: the profile photo is large when the sidebar is open and shrinks to fit when it's folded (76px). */}
        <div className={clsx("flex items-center px-[18px] transition-[gap,padding]", isCollapsed ? "gap-3 py-5" : "gap-4 py-4")}>
          {brandUrl && !brandFailed
            ? <span className="shrink-0 rounded-full p-[2px] shadow-[0_6px_18px_rgba(0,0,0,0.3)]" style={{ background: ACCENT }}><FramedPhoto url={brandUrl} onError={() => setBrandFailed(true)} className={clsx("transition-[width,height]", isCollapsed ? "h-9 w-9" : "h-12 w-12")} /></span>
            : <div className={clsx("grid shrink-0 place-items-center rounded-full font-bold text-sb-active-fg shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_14px_rgba(0,0,0,0.25)] transition-[width,height]", isCollapsed ? "h-10 w-10 text-sm" : "h-[52px] w-[52px] text-base")} style={{ background: ACCENT }}>P</div>}
          <p className={clsx("min-w-0 flex-1 truncate whitespace-nowrap text-[15px] font-semibold tracking-tight transition-opacity", isCollapsed && "opacity-0")}>Personal Dashboard</p>
          {isDrawer && (
            <button ref={drawerCloseRef} type="button" onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="grid h-8 w-8 place-items-center rounded-full text-sb-muted hover:bg-sb-hover hover:text-sb">
              <X size={18} />
            </button>
          )}
        </div>
        <div className="mx-4 border-t border-sb-line" />

        <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col" onKeyDown={handleNavKeys}>
          {!isCollapsed ? (
            <div className="mx-3 mt-4 flex items-center justify-between gap-2 rounded-full border border-sb-line bg-sb-input px-3 py-2 focus-within:border-sb-muted">
              <div className="flex flex-1 items-center gap-2">
                <Search size={15} className="shrink-0 text-sb-muted" />
                <input
                  data-nav-item
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter nav..."
                  aria-label="Filter modules"
                  className="w-full bg-transparent text-xs text-sb outline-none placeholder:text-sb-dim"
                />
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("palette:open"))}
                title="Open Command Palette (⌘K)"
                className="hidden sm:inline-flex items-center rounded-md border border-sb-line bg-sb-hover px-1.5 py-0.5 text-[10px] font-mono text-sb-muted hover:bg-sb-hover hover:text-sb"
              >
                ⌘K
              </button>
            </div>
          ) : (
            <div className="mx-auto mt-3">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("palette:open"))}
                title="Command Palette (⌘K)"
                className="grid h-10 w-10 place-items-center rounded-2xl text-sb-muted hover:bg-sb-hover hover:text-sb transition-colors"
              >
                <Search size={17} />
              </button>
            </div>
          )}

          <ul className="mt-3 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden px-3 pb-3 [scrollbar-width:thin]">
            {nav.map(renderNode)}
            {nav.length === 0 && !isCollapsed && <li className="px-3 py-2 text-sm text-sb-muted">No matching modules</li>}
          </ul>

          <div className="mx-4 border-t border-sb-line" />
          <ul className="flex flex-col gap-1 px-3 py-3">
            {bottomNav.map(renderNode)}
            <li>
              <button
                type="button"
                data-nav-item
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="relative flex w-full items-center gap-3 rounded-2xl px-[17px] py-2.5 text-sm font-medium text-sb hover:bg-sb-hover"
                {...hoverProps({ id: "signout", label: "Sign out" })}
              >
                <LogOut size={18} className="shrink-0" />
                <span className={clsx("truncate whitespace-nowrap transition-opacity", isCollapsed && "opacity-0")}>Sign out</span>
              </button>
            </li>
          </ul>
        </nav>

        <div className="mx-4 border-t border-sb-line" />
        <div className="flex items-center gap-3 px-5 py-4">
          {avatarUrl && !avatarFailed
            ? <FramedPhoto url={avatarUrl} onError={() => setAvatarFailed(true)} className="h-9 w-9 ring-2 ring-sb-line" />
            : <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sb-hover text-sm font-semibold text-sb">{initial}</div>}
          <div className={clsx("min-w-0 flex-1 transition-opacity", isCollapsed && "opacity-0")}>
            <p className="truncate whitespace-nowrap text-sm font-semibold">{displayName}</p>
            <p className="truncate whitespace-nowrap text-xs text-sb-muted">{roleLabel}</p>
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
        transition={{ duration: animate ? 0.3 : 0, ease: "easeInOut" }}
        className="sticky top-4 m-4 hidden h-[calc(100dvh-2rem)] shrink-0 self-start md:block"
      >
        {renderPanel(collapsed, false)}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="absolute -right-3.5 top-[26px] z-10 grid h-7 w-7 place-items-center rounded-full text-sb-active-fg shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_16px_rgba(0,0,0,0.3)]"
          style={{ background: ACCENT }}
        >
          <ChevronLeft size={16} className={clsx("transition-transform duration-300", collapsed && "rotate-180")} />
        </button>
      </motion.aside>

      {collapsed && flyout && (
        <div
          ref={flyoutRef}
          style={{ top: flyout.top, left: flyout.left }}
          className="fixed z-50 hidden flex-col items-start gap-2 md:flex"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          onKeyDown={(event) => {
            if (event.key === "Escape") { setFlyout(null); flyoutTrigger.current?.focus(); return; }
            handleNavKeys(event);
          }}
        >
          <span className="rounded-full px-3 py-1 text-xs font-semibold text-sb-active-fg shadow-lg" style={{ background: ACCENT }}>{flyout.node.label}</span>
          {flyout.node.children && (
            <ul aria-label={flyout.node.label} className="liquid-glass-sb min-w-[190px] rounded-3xl p-1.5">
              {flyout.node.children.map((child) => {
                if (child.soon) {
                  return (
                    <li key={child.id}>
                      <span aria-disabled="true" className="flex cursor-default select-none items-center justify-between gap-3 rounded-2xl px-3 py-2 text-[13px] text-sb-dim">
                        {child.label}
                        <SoonBadge />
                      </span>
                    </li>
                  );
                }
                const active = isRouteActive(child.route!, pathname, search, child.defaultActive);
                return (
                  <li key={child.id}>
                    <Link
                      href={child.route!}
                      data-nav-item
                      aria-current={active ? "page" : undefined}
                      onClick={() => setFlyout(null)}
                      className={clsx("flex items-center justify-between gap-3 rounded-2xl px-3 py-2 text-[13px]", active ? "sb-pill font-semibold text-sb-active-fg" : "text-sb-muted hover:bg-sb-hover hover:text-sb")}
                    >
                      {child.label}
                      {active && <ChevronRight size={14} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        aria-label="Open menu"
        aria-expanded={drawerOpen}
        className="liquid-glass-sb fixed bottom-4 right-4 z-30 grid h-11 w-11 place-items-center rounded-full text-sb md:hidden"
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
              className="fixed inset-0 z-40 bg-black/40"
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
              className="fixed bottom-3 left-3 top-3 z-50 w-[min(300px,calc(100vw-1.5rem))]"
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

function NavLeaf({ node, pillId, active, collapsed, hoverProps }: { node: NavNode; pillId: string; active: boolean; collapsed: boolean; hoverProps: HoverProps }) {
  return (
    <Link
      href={node.route!}
      data-nav-item
      aria-current={active ? "page" : undefined}
      // The Dashboard replays its intro when clicked while already open (the route doesn't remount).
      onClick={node.route === "/dashboard" ? () => window.dispatchEvent(new Event("mood:replay")) : undefined}
      className={clsx(
        "relative flex items-center gap-3 rounded-2xl px-[17px] py-2.5 text-sm font-medium",
        active ? "font-semibold text-sb-active-fg" : "text-sb-muted hover:bg-sb-hover hover:text-sb",
      )}
      {...hoverProps}
    >
      {active && <Pill id={pillId} />}
      {active && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full" style={{ background: ACCENT }} />}
      {node.icon && <AppIcon name={node.icon} size={18} className="relative" />}
      <span className={clsx("relative truncate whitespace-nowrap transition-opacity", collapsed && "opacity-0")}>{node.label}</span>
    </Link>
  );
}

function NavGroup({
  node, idPrefix, pillId, pathname, search, collapsed, open, onToggle, onOpenFlyout, hoverProps,
}: {
  node: NavNode;
  idPrefix: string;
  pillId: string;
  pathname: string;
  search: URLSearchParams;
  collapsed: boolean;
  open: boolean;
  onToggle: () => void;
  onOpenFlyout: (element: HTMLElement) => void;
  hoverProps: HoverProps;
}) {
  const active = isNodeActive(node, pathname, search);
  const listId = `${idPrefix}-group-${node.id}`;
  const expanded = !collapsed && open;
  const children = node.children ?? [];

  return (
    <div>
      <button
        type="button"
        data-nav-item
        aria-expanded={expanded}
        aria-controls={collapsed ? undefined : listId}
        aria-haspopup={collapsed ? "true" : undefined}
        onClick={(event) => (collapsed ? onOpenFlyout(event.currentTarget) : onToggle())}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            if (collapsed) { event.preventDefault(); onOpenFlyout(event.currentTarget); }
            else if (!open) { event.preventDefault(); onToggle(); }
          } else if (event.key === "ArrowLeft" && !collapsed && open) {
            event.preventDefault();
            onToggle();
          }
        }}
        className={clsx(
          "relative flex w-full items-center gap-3 rounded-2xl px-[17px] py-2.5 text-sm font-medium",
          active ? "text-sb" : "text-sb-muted hover:bg-sb-hover hover:text-sb",
        )}
        {...hoverProps}
      >
        {active && collapsed && <Pill id={pillId} />}
        {active && collapsed && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full" style={{ background: ACCENT }} />}
        {node.icon && <AppIcon name={node.icon} size={18} className="relative" />}
        <span className={clsx("relative flex-1 truncate whitespace-nowrap text-left transition-opacity", collapsed && "opacity-0")}>{node.label}</span>
        {!collapsed && (
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="relative shrink-0 text-sb-muted">
            <ChevronDown size={16} />
          </motion.span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.ul
            id={listId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="ml-[26px] overflow-hidden pl-5"
          >
            {children.map((child, index) => {
              const last = index === children.length - 1;
              const childActive = !child.soon && isRouteActive(child.route!, pathname, search, child.defaultActive);
              return (
                <li key={child.id} className="relative py-0.5">
                  {last ? (
                    <span aria-hidden className="absolute -left-5 top-0 h-[calc(50%+1px)] w-4 rounded-bl-xl border-b border-l border-sb-line" />
                  ) : (
                    <>
                      <span aria-hidden className="absolute -left-5 top-0 h-full w-px bg-sb-line" />
                      <span aria-hidden className="absolute -left-5 top-1/2 h-px w-4 bg-sb-line" />
                    </>
                  )}
                  {child.soon ? (
                    <span aria-disabled="true" className="flex cursor-default select-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] text-sb-dim">
                      <span className="truncate">{child.label}</span>
                      <SoonBadge />
                    </span>
                  ) : (
                    <Link
                      href={child.route!}
                      data-nav-item
                      aria-current={childActive ? "page" : undefined}
                      className={clsx(
                        "relative flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px]",
                        childActive ? "font-semibold text-sb-active-fg" : "text-sb-muted hover:bg-sb-hover hover:text-sb",
                      )}
                    >
                      {childActive && <Pill id={pillId} />}
                      <span className="relative truncate">{child.label}</span>
                      {childActive && <ChevronRight size={14} className="relative shrink-0" />}
                    </Link>
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
