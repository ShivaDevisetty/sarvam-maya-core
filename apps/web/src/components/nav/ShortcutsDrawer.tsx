"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { SarvixStag } from "@/components/brand/SarvixLockup";
import { clearRecents, useShortcuts } from "./shortcutsStore";

// The phone's left drawer (ADR 0029, U07, U22): Search, Favorites, Recent and the account, with Settings, Help and
// Sign out. Modules live in the Menu grid, so nothing here repeats them. Lists come from the server, already cleaned and
// filtered by this account's role; a Vault item is never in them.
export function ShortcutsDrawer({ member, name, roleLabel, avatar, buddy, onClose, onNavigate, onSignOut, closeRef }: {
  member: boolean; name: string; roleLabel: string; avatar: ReactNode; buddy?: ReactNode; onClose: () => void; onNavigate: () => void; onSignOut: () => void; closeRef: React.Ref<HTMLButtonElement>;
}) {
  const { favorites, recents } = useShortcuts();
  const row = "flex min-h-[48px] items-center gap-3 rounded-2xl px-3 text-[15px] text-sb hover:bg-sb-hover";
  const section = (label: string, extra?: ReactNode) => (
    <div className="mt-4 flex items-center justify-between px-3 text-xs font-semibold uppercase tracking-[0.1em] text-sb-muted">{label}{extra}</div>
  );
  return (
    <div className="sb-glass flex h-full flex-col overflow-y-auto rounded-r-card pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[var(--sx-safe-top)] text-sb">
      <div className="flex items-center gap-3 px-4 pb-2 pt-4">
        <span className="shrink-0">{avatar}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold [overflow-wrap:anywhere]">{name}</span>
          <Link replace href={member ? "/account" : "/settings?section=account"} onClick={onNavigate} className="text-sm font-medium text-accent-text">View account</Link>
          <span className="sr-only">, {roleLabel}</span>
        </span>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close menu" className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-sb-hover">
          <AppIcon name="close" size={22} />
        </button>
      </div>
      <div className="px-2">
        <button type="button" onClick={() => { onClose(); window.dispatchEvent(new Event("palette:open")); }} className="flex min-h-[48px] w-full items-center gap-3 rounded-full bg-sb-input px-4 text-left text-sb-muted">
          <AppIcon name="search" size={20} /> Search
        </button>
        {section("Favorites")}
        {favorites.length ? (
          <ul>{favorites.map((f) => <li key={f.route}><Link replace href={f.route} onClick={onNavigate} className={row}><AppIcon name="star" size={20} className="text-accent-text" /><span title={f.label} className="min-w-0 flex-1 truncate">{f.label}</span></Link></li>)}</ul>
        ) : (
          <p className="px-3 py-2 text-sm text-sb-muted">Tap ☆ at the top of any page to keep it here.</p>
        )}
        {section("Recent", recents.length > 0 && <button type="button" onClick={() => void clearRecents()} className="min-h-[44px] rounded-full px-3 text-xs normal-case tracking-normal text-accent-text">Clear</button>)}
        {recents.length ? (
          <ul>{recents.map((r) => <li key={r.route}><Link replace href={r.route} onClick={onNavigate} className={row}><AppIcon name="clock" size={20} /><span title={r.label} className="min-w-0 flex-1 truncate">{r.label}</span></Link></li>)}</ul>
        ) : (
          <p className="px-3 py-2 text-sm text-sb-muted">Pages you open show up here.</p>
        )}
        <div className="mx-3 my-3 h-px bg-sb-line" />
        <ul>
          <li><Link replace href={member ? "/account" : "/settings"} onClick={onNavigate} className={row}><AppIcon name={member ? "key" : "settings"} size={20} />{member ? "Account" : "Settings"}</Link></li>
          <li><Link replace href={member ? "/account?section=help" : "/settings?section=contact"} onClick={onNavigate} className={row}><AppIcon name="help" size={20} />Help &amp; Support</Link></li>
          <li><button type="button" onClick={onSignOut} className={`${row} w-full text-sb-danger`}><AppIcon name="logout" size={20} />Sign out</button></li>
        </ul>
      </div>
      <div className="mt-auto flex items-center gap-2 px-5 pt-4"><SarvixStag size={28} /><span className="flex-1 text-xs text-sb-muted">SARVIX CORE</span>{buddy}</div>
    </div>
  );
}
