"use client";

import { useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/AppIcon";
import type { IconName } from "@/components/icons/iconRegistry";
import { FramedPhoto } from "@/components/ui/FramedPhoto";
import { signOutAndClear } from "@/lib/signOutClean";
import { memberPage } from "@/lib/accountSections";

// The Account page's profile header and grouped rows (docs/mobile-ui/README.md, the Telegram-style Settings of 2026-12-04).
// The admin's open Settings' sections and show on phones only (laptops have Settings). A member's are their Account's own
// pages (/account?section=...), at every width: a member has no Settings. `soon`: a placeholder, greyed with its reason.
type Row = { label: string; icon: IconName; href?: string; sub?: string; soon?: string };
type Group = { title?: string; rows: Row[] };

const ADMIN_GROUPS: Group[] = [
  { rows: [
    { label: "Edit profile", icon: "profile", href: "/settings?section=account" },
    { label: "Sync & Backup", icon: "upload", href: "/settings?section=sync" },
    { label: "Notifications", icon: "notification", href: "/settings?section=notifications" },
  ] },
  { rows: [
    { label: "Appearance", icon: "appearance", href: "/settings?section=appearance" },
    { label: "Privacy & Security", icon: "security", href: "/settings?section=security" },
    { label: "Settings", icon: "settings", href: "/settings" },
  ] },
  { rows: [
    { label: "Help & Support", icon: "help", href: "/settings?section=contact" },
    { label: "About & Legal", icon: "info", href: "/settings?section=about" },
  ] },
];

const page = memberPage;
const MEMBER_GROUPS: Group[] = [
  { title: "Preferences", rows: [
    { label: "Appearance", icon: "appearance", href: page("appearance") },
    { label: "Region & Formats", icon: "language", href: page("region") },
    { label: "Notifications", icon: "notification", soon: "Set by your administrator" },
  ] },
  { title: "Account and data", rows: [
    { label: "Privacy & Security", icon: "security", href: page("security"), sub: "Password, sign out everywhere" },
    { label: "Storage", icon: "upload", href: page("storage"), sub: "Your own Google Drive" },
  ] },
  { title: "Help and information", rows: [
    { label: "Help & Support", icon: "help", href: page("help") },
    { label: "Membership", icon: "gift", href: page("membership"), sub: "Free" },
    { label: "Planned Features", icon: "star", href: page("planned") },
    { label: "About & Legal", icon: "info", href: page("about") },
  ] },
];

export function AccountMenu({ role, name, email, avatarUrl }: { role: "ADMIN" | "MEMBER"; name: string | null; email: string | null; avatarUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  const shown = name?.trim() || "Account";
  const admin = role === "ADMIN";
  const groups = admin ? ADMIN_GROUPS : MEMBER_GROUPS;
  return (
    <div className={`mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-2 ${admin ? "md:hidden" : "md:pt-4"}`}>
      <div className="flex flex-col items-center gap-2 pt-1 text-center">
        {avatarUrl && !failed ? (
          <FramedPhoto url={avatarUrl} onError={() => setFailed(true)} className="h-24 w-24 rounded-full" />
        ) : (
          <span className="grid h-24 w-24 place-items-center rounded-full bg-container text-4xl font-semibold text-on-container">{shown.charAt(0).toUpperCase()}</span>
        )}
        <div className="min-w-0 max-w-full">
          <p className="break-words text-xl font-semibold">{shown}</p>
          {email && <p className="break-all text-sm text-muted">{email}</p>}
          <p className="mt-1.5 flex flex-wrap justify-center gap-1.5 text-xs">
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-muted">{admin ? "Administrator" : "Member"}</span>
            <Link href={admin ? "/settings?section=membership" : page("membership")} className="rounded-full bg-container px-2 py-0.5 font-semibold text-on-container">Free</Link>
          </p>
        </div>
        <Link href={admin ? "/settings?section=account" : page("profile")} className="rounded-full bg-container px-4 py-2 text-sm font-semibold text-on-container">Edit profile</Link>
      </div>
      {groups.map((group, i) => (
        <div key={i}>
          {group.title && <h2 className="px-4 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{group.title}</h2>}
          <ul className="overflow-hidden rounded-card bg-surface shadow-card">
            {group.rows.map((row) => (
              <li key={row.label} className="border-b border-line last:border-b-0">
                {row.soon ? (
                  <div className="flex min-h-[52px] items-center gap-3 px-4 py-3 text-base text-muted">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-muted"><AppIcon name={row.icon} size={20} /></span>
                    <span className="min-w-0 flex-1 break-words">{row.label}<span className="block text-xs">{row.soon}</span></span>
                    <span className="shrink-0 rounded-full border border-dashed border-muted px-2 py-0.5 text-xs">Not available</span>
                  </div>
                ) : (
                  <Link href={row.href!} className="flex min-h-[52px] items-center gap-3 px-4 py-3 text-base hover:bg-surface-muted">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-container text-on-container"><AppIcon name={row.icon} size={20} /></span>
                    <span className="min-w-0 flex-1 break-words">{row.label}{row.sub && <span className="block text-xs text-muted">{row.sub}</span>}</span>
                    <AppIcon name="arrow-right" size={18} className="shrink-0 text-muted" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <button type="button" onClick={() => signOutAndClear()} className="flex min-h-[52px] items-center gap-3 rounded-card bg-surface px-4 py-3 text-base font-semibold text-danger shadow-card">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-danger/10"><AppIcon name="logout" size={20} /></span>
        Sign out
      </button>
    </div>
  );
}
