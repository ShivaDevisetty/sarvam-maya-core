"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { DemoBadge } from "@/components/ui/LiveNumber";
import { SarvixMark, SarvixWordmark } from "@/components/brand/SarvixLockup";
import { BOTTOM_NAV, groupsOf } from "@/components/sidebar/nav-config";
import { navFromLayout, type NavLayout } from "@/components/sidebar/navLayout";
import { MEMBER_HOME, memberCanOpen, quickAddFor } from "@/lib/admins";
import { signOutAndClear } from "@/lib/signOutClean";
import { useDesktop } from "@/lib/useDesktop";

const PILL_MOVE = { duration: 0.3, ease: [0.22, 1, 0.36, 1] } as const; // Sarvix's indicator curve, kept under 300 ms
const onRoute = (route: string, pathname: string) => pathname === route || pathname.startsWith(`${route}/`);
// Menus grow from their button: 160 ms in, 120 ms out, no bounce (DESIGN.md §4).
const MENU_MOTION = {
  initial: { opacity: 0, scale: 0.96, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.16, ease: [0.23, 1, 0.32, 1] } },
  exit: { opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12, ease: "easeOut" } },
} as const;

// Up/Down (and Home/End) move between a menu's items; Left/Right between the tabs.
function moveFocus(event: ReactKeyboardEvent<HTMLElement>, selector: string, keys: [string, string]) {
  const [back, forward] = keys;
  if (![back, forward, "Home", "End"].includes(event.key)) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(selector));
  if (!items.length) return;
  const at = items.indexOf(document.activeElement as HTMLElement);
  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === forward ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
  items[next]?.focus();
}

// Laptops only: Sarvix's top bar (ADR 0024), four pills across the top of every page. The brand; this account's sidebar
// groups as tabs, a solid pill on the open one; search, quick add and the bell; and the account, whose menu holds
// Account, Settings and Sign out. The rail (components/Sidebar.tsx) lists every page. Phones keep the bottom bar.
// The role comes from the layout, and a member's tabs and quick actions are only their pages.
export function TopBar({ role, name, avatarUrl, navLayout = null }: { role: string; name: string | null; avatarUrl: string | null; navLayout?: NavLayout | null }) {
  const desktop = useDesktop();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState<"add" | "account" | "search" | null>(null);
  const [query, setQuery] = useState("");
  const [pick, setPick] = useState(0);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});
  const [photoFailed, setPhotoFailed] = useState(false);
  const menus = useRef<HTMLDivElement>(null);
  const member = role === "MEMBER";
  const groups = useMemo(() => groupsOf(navFromLayout(navLayout).filter((node) => node.heading || !member || memberCanOpen(node.route))), [navLayout, member]);
  // The search field's list: this account's modules by name (Vault and Settings for the admin), then Search everything.
  const modules = useMemo(() => [
    ...groups.flatMap((group) => group.links.map((link) => ({ label: link.label, route: link.route, group: group.label }))),
    ...(member ? [] : BOTTOM_NAV.flatMap((node) => (node.heading ? [] : [{ label: node.label, route: node.route, group: "" }]))),
  ], [groups, member]);
  const words = query.trim().toLowerCase();
  const matches = modules.filter((m) => !words || m.label.toLowerCase().includes(words)).slice(0, 7);
  const options = [...matches.map((m) => ({ ...m, everything: false })), ...(words ? [{ label: `Search everything for “${query.trim()}”`, route: "", group: "Ctrl K", everything: true }] : [])];

  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => { if (open !== "search") { setQuery(""); setPick(0); } }, [open]);
  // A menu opened from the keyboard or a click puts focus on its first item.
  useEffect(() => {
    if (open !== "add" && open !== "account") return;
    const frame = requestAnimationFrame(() => menus.current?.querySelector<HTMLElement>(`[data-menu="${open}"] [role="menuitem"]`)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        triggers.current[open]?.focus();
        setOpen(null);
      } else if (!menus.current?.contains(event.target as Node)) setOpen(null);
    };
    window.addEventListener("keydown", close);
    window.addEventListener("mousedown", close);
    return () => { window.removeEventListener("keydown", close); window.removeEventListener("mousedown", close); };
  }, [open]);

  const pill = "flex h-[60px] items-center rounded-full bg-[var(--surface)]";
  // Before the width is known (the server's HTML, the first paint), laptops get an empty bar of the same height, so
  // the page doesn't jump down 76px when the real one arrives (CLS, T24). Phones never see it (md:).
  if (!desktop) return <div aria-hidden className="hidden px-4 pt-4 md:block"><div className={`${pill} invisible`} /></div>;
  const displayName = name || "Account";
  const menuItem = "flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-start text-sm text-fg outline-none hover:bg-surface-muted focus-visible:bg-surface-muted";
  const iconButton = "sx-press grid h-11 w-11 place-items-center rounded-full";
  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    setOpen(null);
    if (option.everything) window.dispatchEvent(new CustomEvent("palette:open", { detail: query.trim() }));
    else router.push(option.route);
  };
  const onSearchKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (options.length) setPick((at) => (at + (event.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (options.length) choose(Math.min(pick, options.length - 1));
      else if (words) { setOpen(null); window.dispatchEvent(new CustomEvent("palette:open", { detail: query.trim() })); }
    }
  };

  return (
    <header ref={menus} data-topbar className="relative z-30 flex items-center gap-4 px-4 pt-4">
      {/* The mark stands on the frame with nothing behind it: Brand Kit V3.2's swirl-S and its SARVIX CORE wordmark.
          Small laptops keep the mark only, so the tabs have room. */}
      <Link href={member ? MEMBER_HOME : "/dashboard"} aria-label="Sarvix Core, Home" className="flex h-[60px] shrink-0 items-center gap-3 pe-2">
        <SarvixMark size={52} />
        <span aria-hidden="true" className="hidden leading-none lg:grid">
          <SarvixWordmark tagline={false} />
        </span>
      </Link>

      <nav aria-label="Groups" onKeyDown={(event) => moveFocus(event, "a", ["ArrowLeft", "ArrowRight"])} className={`${pill} mx-auto min-w-0 gap-2 overflow-x-auto p-[7px] [scrollbar-width:none]`}>
        {groups.map((group) => {
          const active = group.links.some((link) => onRoute(link.route, pathname));
          return (
            <Link key={group.label} href={group.links[0].route} aria-current={active ? "page" : undefined}
              className={`sx-press relative grid h-[46px] shrink-0 place-items-center rounded-full px-3 text-sm transition-colors duration-300 lg:px-[17px] lg:text-[15.5px] ${active ? "text-[var(--btn-fg)]" : "text-muted hover:bg-surface-muted hover:text-fg"}`}>
              {active && <motion.span layoutId="topbar-pill" transition={PILL_MOVE} aria-hidden className="absolute inset-0 rounded-full bg-[var(--btn-bg)]" />}
              <span className="relative whitespace-nowrap">{group.label}</span>
            </Link>
          );
        })}
      </nav>

      <DemoBadge short />
      <div className={`${pill} shrink-0 gap-1.5 px-2.5`}>
        <div className="relative flex items-center">
          <button type="button" ref={(el) => { triggers.current.search = el; }} onClick={() => setOpen(open === "search" ? null : "search")}
            aria-label="Search modules" aria-expanded={open === "search"} aria-controls="topbar-search" title="Search modules (Ctrl K searches everything)"
            className={`${iconButton} text-fg hover:bg-surface-muted`}>
            <AppIcon name="search" size={20} />
          </button>
          <AnimatePresence initial={false}>
            {open === "search" && (
              <motion.input key="field" autoFocus value={query} onChange={(event) => { setQuery(event.target.value); setPick(0); }} onKeyDown={onSearchKey}
                role="combobox" aria-expanded aria-controls="topbar-search" aria-activedescendant={options.length ? `topbar-option-${Math.min(pick, options.length - 1)}` : undefined}
                aria-label="Search modules" placeholder="Search modules…" autoComplete="off"
                initial={{ width: 0, opacity: 0 }} animate={{ width: 200, opacity: 1, transition: { duration: 0.24, ease: [0.23, 1, 0.32, 1] } }} exit={{ width: 0, opacity: 0, transition: { duration: 0.16 } }}
                className="h-11 min-w-0 bg-transparent pe-2 text-sm text-fg outline-none placeholder:text-muted" />
            )}
          </AnimatePresence>
          <AnimatePresence>
            {open === "search" && (
              <motion.ul key="list" id="topbar-search" role="listbox" aria-label="Matching modules" {...MENU_MOTION} style={{ transformOrigin: "top left" }}
                className="liquid-glass absolute start-0 top-14 z-50 w-72 rounded-2xl p-1.5">
                {options.length ? options.map((option, i) => (
                  <li key={`${option.route}-${option.label}`} id={`topbar-option-${i}`} role="option" aria-selected={i === Math.min(pick, options.length - 1)}
                    onMouseDown={(event) => event.preventDefault()} onClick={() => choose(i)} onMouseEnter={() => setPick(i)}
                    className={`flex h-10 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-sm ${i === Math.min(pick, options.length - 1) ? "bg-surface-muted" : ""}`}>
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {option.group && <span className="shrink-0 text-xs text-muted">{option.group}</span>}
                  </li>
                )) : <li className="px-2.5 py-2 text-sm text-muted">No module by that name.</li>}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
        <div className="relative">
          <button type="button" ref={(el) => { triggers.current.add = el; }} onClick={() => setOpen(open === "add" ? null : "add")} aria-label="Quick add" aria-haspopup="menu" aria-expanded={open === "add"}
            className={`${iconButton} bg-[var(--btn-bg)] text-[var(--btn-fg)]`}>
            <AppIcon name="add" size={20} className={`transition-transform duration-200 ${open === "add" ? "rotate-45" : ""}`} />
          </button>
          <AnimatePresence>
          {open === "add" && (
            <motion.ul key="add" data-menu="add" role="menu" aria-label="Quick add" {...MENU_MOTION} style={{ transformOrigin: "top right" }}
              onKeyDown={(event) => moveFocus(event, '[role="menuitem"]', ["ArrowUp", "ArrowDown"])}
              className="liquid-glass absolute end-0 top-14 z-50 w-56 rounded-2xl p-1.5">
              {quickAddFor(role).map((action) => (
                <li key={action.route} role="none">
                  <button type="button" role="menuitem" className={menuItem}
                    onClick={() => { setOpen(null); router.push(action.route); window.dispatchEvent(new CustomEvent(action.event)); }}>
                    {action.label}
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
          </AnimatePresence>
        </div>
        <span className={iconButton}><NotificationCenter /></span>
      </div>

      <div className="relative shrink-0">
        <button type="button" ref={(el) => { triggers.current.account = el; }} onClick={() => setOpen(open === "account" ? null : "account")} aria-haspopup="menu" aria-expanded={open === "account"}
          aria-label={`Account: ${displayName} ${member ? "Member" : "Administrator"}`} /* the visible words, in order (WCAG 2.5.3) */ className={`${pill} sx-press gap-2.5 ps-2 pe-3 hover:bg-surface-muted lg:pe-4`}>
          {avatarUrl && !photoFailed ? (
            <FramedPhoto url={avatarUrl} onError={() => setPhotoFailed(true)} className="h-11 w-11 rounded-full" />
          ) : (
            <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full bg-container text-sm font-bold text-on-container">{displayName.charAt(0).toUpperCase()}</span>
          )}
          <span className="hidden text-start leading-tight lg:grid">
            <span title={displayName} className="max-w-[160px] truncate text-[15px] font-medium">{displayName}</span>{" "}
            <span className="text-xs text-muted">{member ? "Member" : "Administrator"}</span>
          </span>
          <AppIcon name="arrow-down" size={16} className={`text-muted transition-transform duration-300 ${open === "account" ? "rotate-180" : ""}`} />
        </button>
        <AnimatePresence>
        {open === "account" && (
          <motion.div key="account" data-menu="account" role="menu" aria-label="Account" {...MENU_MOTION} style={{ transformOrigin: "top right" }}
            onKeyDown={(event) => moveFocus(event, '[role="menuitem"]', ["ArrowUp", "ArrowDown"])}
            className="liquid-glass absolute end-0 top-[68px] z-50 w-60 rounded-2xl p-1.5">
            <Link role="menuitem" href="/account" className={menuItem}><AppIcon name="key" size={18} />Account</Link>
            {!member && <Link role="menuitem" href="/settings" className={menuItem}><AppIcon name="settings" size={18} />Settings</Link>}
            <button type="button" role="menuitem" onClick={() => signOutAndClear()} className={`${menuItem} text-danger hover:bg-danger/10`}>
              <AppIcon name="logout" size={18} />Sign out
            </button>
          </motion.div>
        )}
        </AnimatePresence>
      </div>
    </header>
  );
}
