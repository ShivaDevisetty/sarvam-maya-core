"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  LayoutDashboard, Dumbbell, Calendar, Clock, FileText, Folder,
  Stamp, ChevronDown, Wallet, Landmark, Repeat, Receipt,
  Target, Users, Plane, MessageCircle, Lock, Settings, LogOut,
} from "lucide-react";

// Modules Admin can toggle for User1 - matches ModuleName enum in prisma/schema.prisma
type ModuleKey =
  | "dashboard" | "fitness" | "calendar" | "deadlines" | "notes" | "files"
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

  // Admin sees everything. User1 sees only what's in allowedModules
  // (populated from ModulePermission rows) - Settings is always admin-only
  // regardless of any permission row.
  const canSee = (key: ModuleKey, adminOnly?: boolean) => {
    if (adminOnly) return role === "ADMIN";
    if (role === "ADMIN") return true;
    return allowedModules.includes(key);
  };

  return (
    <motion.aside
      initial={{ x: -16, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="flex h-screen w-64 flex-col justify-between border-r border-surface-muted bg-surface p-4"
    >
      <div className="flex flex-col gap-1">
        {NAV_ITEMS.filter((i) => canSee(i.key, i.adminOnly)).map((item) => (
          <NavLink key={item.key} {...item} />
        ))}

        <CollapsibleGroup
          label="Money"
          open={moneyOpen}
          onToggle={() => setMoneyOpen((v) => !v)}
          items={MONEY_ITEMS.filter((i) => canSee(i.key))}
        />

        {MORE_ITEMS.filter((i) => canSee(i.key)).map((item) => (
          <NavLink key={item.key} {...item} />
        ))}

        <CollapsibleGroup
          label="Other"
          open={otherOpen}
          onToggle={() => setOtherOpen((v) => !v)}
          items={OTHER_ITEMS.filter((i) => canSee(i.key, i.adminOnly))}
        />
      </div>

      <button className="flex items-center gap-3 rounded-card px-3 py-2 text-sm text-red-500 hover:bg-surface-muted">
        <LogOut size={18} />
        Sign out
      </button>
    </motion.aside>
  );
}

function NavLink({ label, icon: Icon }: { label: string; icon: React.ElementType }) {
  return (
    <a
      href="#"
      className="flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium hover:bg-surface-muted"
    >
      <Icon size={18} />
      {label}
    </a>
  );
}

function CollapsibleGroup({
  label,
  open,
  onToggle,
  items,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  items: { key: string; label: string; icon: React.ElementType }[];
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
          {items.map((item) => (
            <NavLink key={item.key} {...item} />
          ))}
        </div>
      )}
    </div>
  );
}
