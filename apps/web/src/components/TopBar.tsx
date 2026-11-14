"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/icons/AppIcon";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { quickAddFor } from "@/lib/admins";
import { useDesktop } from "@/lib/useDesktop";

// Laptops only: the bar above every page. Search opens the command palette, + the quick actions this role may use, then
// the bell and who is signed in. Phones keep these in the page header and the + button. The role comes from the layout.
export function TopBar({ role, name, avatarUrl }: { role: string; name: string | null; avatarUrl: string | null }) {
  const desktop = useDesktop();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!adding) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menu.current?.contains(event.target as Node)) setAdding(false);
    };
    window.addEventListener("keydown", close);
    window.addEventListener("mousedown", close);
    return () => { window.removeEventListener("keydown", close); window.removeEventListener("mousedown", close); };
  }, [adding]);

  if (!desktop) return null;
  const displayName = name || "Account";
  return (
    <div className="flex items-center gap-3 rounded-card bg-surface px-4 py-3.5">
      <button type="button" onClick={() => window.dispatchEvent(new Event("palette:open"))}
        className="flex h-11 w-[min(360px,40%)] items-center gap-2.5 rounded-full bg-surface-muted px-4 text-left text-sm text-muted">
        <AppIcon name="search" size={18} />
        <span>Search everything</span>
      </button>
      <span className="flex-1" />
      <div ref={menu} className="relative">
        <button type="button" onClick={() => setAdding(!adding)} aria-label="Quick add" aria-haspopup="menu" aria-expanded={adding}
          className="grid h-11 w-11 place-items-center rounded-full bg-surface-muted text-fg">
          <AppIcon name="add" size={20} />
        </button>
        {adding && (
          <ul role="menu" aria-label="Quick add" className="liquid-glass absolute right-0 top-12 z-50 w-56 rounded-2xl p-1.5">
            {quickAddFor(role).map((action) => (
              <li key={action.route} role="none">
                <button type="button" role="menuitem" className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-fg hover:bg-surface-muted"
                  onClick={() => { setAdding(false); router.push(action.route); window.dispatchEvent(new CustomEvent(action.event)); }}>
                  {action.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <span className="grid h-11 w-11 place-items-center rounded-full bg-surface-muted"><NotificationCenter /></span>
      <div className="flex items-center gap-2.5 pl-1">
        {avatarUrl && !photoFailed ? (
          <FramedPhoto url={avatarUrl} onError={() => setPhotoFailed(true)} className="h-10 w-10 rounded-full" />
        ) : (
          <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-full bg-container text-sm font-bold text-on-container">{displayName.charAt(0).toUpperCase()}</span>
        )}
        <span className="grid leading-tight">
          <span className="max-w-[180px] truncate text-sm font-bold">{displayName}</span>
          <span className="text-xs text-muted">{role === "ADMIN" ? "Administrator" : "Member"}</span>
        </span>
      </div>
    </div>
  );
}
