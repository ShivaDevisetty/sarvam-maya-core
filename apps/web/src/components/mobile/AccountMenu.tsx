"use client";

import { useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import { signOutAndClear } from "@/lib/signOutClean";

// Phones: the Account page's profile header and grouped rows (docs/mobile-ui/README.md). Every row opens something the
// app already has: the admin's Settings sections, or a member's own cards further down this page. Laptops keep the
// Account page as it was (this renders under md only).
type Row = { label: string; icon: IconName; href: string };

const ADMIN_GROUPS: Row[][] = [
  [
    { label: "My Profile", icon: "profile", href: "/settings?section=account" },
    { label: "Sync & Backup", icon: "upload", href: "/settings?section=sync" },
    { label: "Notifications", icon: "notification", href: "/settings?section=notifications" },
  ],
  [
    { label: "Appearance", icon: "appearance", href: "/settings?section=appearance" },
    { label: "Security & Privacy", icon: "security", href: "/settings?section=security" },
    { label: "Settings", icon: "settings", href: "/settings" },
  ],
  [
    { label: "Help & Support", icon: "help", href: "/settings?section=contact" },
    { label: "About SARVIX CORE", icon: "info", href: "/settings?section=about" },
  ],
];

// A member has no Settings: their profile, region, appearance, password, storage, help, membership and the rest are the cards below.
const MEMBER_GROUPS: Row[][] = [
  [
    { label: "Edit profile", icon: "profile", href: "#account-profile" },
    { label: "Region & Formats", icon: "language", href: "#account-region" },
    { label: "Appearance", icon: "appearance", href: "#account-appearance" },
  ],
  [
    { label: "Security & Privacy", icon: "security", href: "#account-password" },
    { label: "Sync & Backup", icon: "upload", href: "#account-storage" },
  ],
  [
    { label: "Help & Support", icon: "help", href: "#account-help" },
    { label: "Membership", icon: "gift", href: "#account-membership" },
    { label: "Planned Features", icon: "star", href: "#account-planned" },
    { label: "About & Legal", icon: "info", href: "#account-about" },
  ],
];

export function AccountMenu({ role, name, email, avatarUrl }: { role: "ADMIN" | "MEMBER"; name: string | null; email: string | null; avatarUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  const shown = name?.trim() || "Account";
  const groups = role === "ADMIN" ? ADMIN_GROUPS : MEMBER_GROUPS;
  return (
    <div className="flex flex-col gap-4 px-4 pb-2 md:hidden">
      <div className="flex flex-col items-center gap-2 pt-1 text-center">
        {avatarUrl && !failed ? (
          <FramedPhoto url={avatarUrl} onError={() => setFailed(true)} className="h-24 w-24 rounded-full" />
        ) : (
          <span className="grid h-24 w-24 place-items-center rounded-full bg-container text-4xl font-semibold text-on-container">{shown.charAt(0).toUpperCase()}</span>
        )}
        <div className="min-w-0 max-w-full">
          <p className="break-words text-xl font-semibold">{shown}</p>
          {email && <p className="break-all text-sm text-muted">{email}</p>}
        </div>
        {role === "ADMIN" && (
          <Link href="/settings?section=account" className="rounded-full bg-container px-4 py-2 text-sm font-semibold text-on-container">Edit profile</Link>
        )}
      </div>
      {groups.map((rows, i) => (
        <ul key={i} className="overflow-hidden rounded-card bg-surface shadow-card">
          {rows.map((row) => (
            <li key={row.label} className="border-b border-line last:border-b-0">
              <Link href={row.href} className="flex min-h-[52px] items-center gap-3 px-4 py-3 text-base hover:bg-surface-muted">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-container text-on-container"><AppIcon name={row.icon} size={20} /></span>
                <span className="min-w-0 flex-1 truncate">{row.label}</span>
                <AppIcon name="arrow-right" size={18} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      ))}
      <button type="button" onClick={() => signOutAndClear()} className="flex min-h-[52px] items-center gap-3 rounded-card bg-surface px-4 py-3 text-base font-semibold text-danger shadow-card">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-danger/10"><AppIcon name="logout" size={20} /></span>
        Sign out
      </button>
    </div>
  );
}
