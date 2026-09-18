"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { motion } from "framer-motion";
import {
  LayoutDashboard, Dumbbell, Calendar, Clock, ListTodo, FileText, Folder, Search,
  Stamp, ChevronDown, Wallet, Landmark, Repeat, Receipt,
  Target, Users, Plane, MessageCircle, Lock, Settings, LogOut,
} from "lucide-react";

// Modules Admin can toggle for User1 - matches ModuleName enum in prisma/schema.prisma
type ModuleKey =
  | "dashboard" | "fitness" | "calendar" | "deadlines" | "tasks" | "notes" | "files"
  | "visa" | "finance" | "banking" | "subscriptions" | "bills"
  | "habits" | "family" | "travel" | "chatbot" | "vault" | "settings";

interface SidebarProps {
  role: "ADMIN" | "USER";
  // For USER role: which modules they're allowed to even see in the nav.
  // Admin ignores this entirely and sees everything.
  allowedModules?: ModuleKey[];
}

const NAV_ITEMS: { key: ModuleKey; label: string; icon: React.ElementType; adminOnly?: boolean }[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "fitness", label: "Fitness", icon: Dumbbell },
  { key: "calendar", label: "Calendar", icon: Calendar },
  { key: "deadlines", label: "Deadlines", icon: Clock },
  { key: "tasks", label: "To Do", icon: ListTodo },
  { key: "notes", label: "Notes", icon: FileText },
  { key: "files", label: "Files", icon: Folder },
  { key: "visa", label: "Visa/Immigration Tracker", icon: Stamp },
];

const MONEY_ITEMS: { key: ModuleKey; label: string; icon: React.ElementType }[] = [
  { key: "finance", label: "Finance/Spending", icon: Wallet },
  { key: "banking", label: "Banking", icon: Landmark },
  { key: "subscriptions", label: "Subscriptions", icon: Repeat },
  { key: "bills", label: "Bills", icon: Receipt },
];

const MORE_ITEMS: { key: ModuleKey; label: string; icon: React.ElementType }[] = [
  { key: "habits", label: "Habits", icon: Target },
  { key: "family", label: "Family", icon: Users },
  { key: "travel", label: "Travel/Trips", icon: Plane },
  { key: "chatbot", label: "Chatbot", icon: MessageCircle },
];

const OTHER_ITEMS: { key: ModuleKey; label: string; icon: React.ElementType; adminOnly?: boolean }[] = [
  { key: "vault", label: "Vault", icon: Lock },
  { key: "settings", label: "Settings", icon: Settings, adminOnly: true },
];

export function Sidebar({ role, allowedModules = [] }: SidebarProps) {
  const [moneyOpen, setMoneyOpen] = useState(true);
  const [otherOpen, setOtherOpen] = useState(true);
  const [search, setSearch] = useState("");
  const pathname = usePathname();

  // Admin sees everything. User1 sees only what's in allowedModules
  // (populated from ModulePermission rows) - Settings is always admin-only
  // regardless of any permission row.
  const canSee = (key: ModuleKey, adminOnly?: boolean) => {
    if (adminOnly) return role === "ADMIN";
    if (role === "ADMIN") return true;
    return allowedModules.includes(key);
  };

  const matchesSearch = (label: string) => label.toLowerCase().includes(search.toLowerCase());

  return (
    <motion.aside
      initial={{ x: -16, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="hidden h-screen w-[304px] shrink-0 border-r border-surface-muted bg-surface md:flex"
    >
      <div className="flex w-16 flex-col items-center gap-3 border-r border-surface-muted bg-white py-4">
        <Link href="/" aria-label="Dashboard" className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-accent text-white"><LayoutDashboard size={19} /></Link>
        {[
          { href: "/fitness", label: "Fitness", icon: Dumbbell },
          { href: "/calendar", label: "Calendar", icon: Calendar },
          { href: "/tasks", label: "To Do", icon: ListTodo },
        ].map(({ href, ...item }) => <Link key={href} href={href} aria-label={item.label} className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${pathname === href ? "bg-gray-900 text-white" : "text-gray-400 hover:bg-surface-muted"}`}><item.icon size={18} /></Link>)}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
        <div>
          <div className="mb-5 flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-sm font-bold text-accent">{role === "ADMIN" ? "A" : "U"}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">Personal Dashboard</p><p className="text-xs text-gray-400">{role === "ADMIN" ? "Administrator" : "Personal account"}</p></div>
          </div>
          <label className="mb-5 flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2"><Search size={16} className="shrink-0 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search modules" className="w-full bg-transparent text-sm outline-none placeholder:text-gray-400" /></label>

          <div className="flex flex-col gap-1">
            {NAV_ITEMS.filter((i) => canSee(i.key, i.adminOnly) && matchesSearch(i.label)).map(({ key, ...item }) => <NavLink key={key} itemKey={key} {...item} active={pathname === (key === "dashboard" ? "/" : `/${key}`)} />)}
            <CollapsibleGroup label="Money" open={moneyOpen} onToggle={() => setMoneyOpen((v) => !v)} items={MONEY_ITEMS.filter((i) => canSee(i.key) && matchesSearch(i.label))} pathname={pathname} />
            {MORE_ITEMS.filter((i) => canSee(i.key) && matchesSearch(i.label)).map(({ key, ...item }) => <NavLink key={key} itemKey={key} {...item} active={pathname === `/${key}`} />)}
            <CollapsibleGroup label="Other" open={otherOpen} onToggle={() => setOtherOpen((v) => !v)} items={OTHER_ITEMS.filter((i) => canSee(i.key, i.adminOnly) && matchesSearch(i.label))} pathname={pathname} />
          </div>
        </div>
        <button onClick={() => signOut({ callbackUrl: "/login" })} className="flex items-center gap-3 rounded-card px-3 py-2 text-sm text-red-500 hover:bg-surface-muted"><LogOut size={18} />Sign out</button>
      </div>
    </motion.aside>
  );
}

function NavLink({ itemKey, label, icon: Icon, active }: { itemKey: string; label: string; icon: React.ElementType; active?: boolean }) {
  return (
    <Link
      href={itemKey === "dashboard" ? "/" : `/${itemKey}`}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active ? "bg-surface-muted text-gray-900" : "text-gray-500 hover:bg-surface-muted"}`}
    >
      <Icon size={18} />
      {label}
    </Link>
  );
}

function CollapsibleGroup({
  label,
  open,
  onToggle,
  items,
  pathname,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  items: { key: string; label: string; icon: React.ElementType }[];
  pathname: string;
}) {
  if (items.length === 0) return null;

  return (
    <div>
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between rounded-card px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-500 hover:bg-surface-muted"
      >
        {label}
        <motion.span animate={{ rotate: open ? 180 : 0 }}>
          <ChevronDown size={14} />
        </motion.span>
      </button>
      {open && (
        <div className="ml-2 flex flex-col gap-1 border-l border-surface-muted pl-2">
          {items.map(({ key, ...item }) => (
            <NavLink key={key} itemKey={key} {...item} active={pathname === `/${key}`} />
          ))}
        </div>
      )}
    </div>
  );
}
