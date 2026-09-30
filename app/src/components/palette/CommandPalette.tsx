"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Calendar,
  CheckSquare,
  Clock,
  Compass,
  CreditCard,
  DollarSign,
  Download,
  FileText,
  Folder,
  Heart,
  HelpCircle,
  Key,
  LayoutDashboard,
  Moon,
  Plane,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import { WORLDS } from "@/components/mood/registry";
import { applyPalette } from "@/theme/applyPalette";
import { DEFAULT_PALETTE } from "@/theme/palettes";

interface CommandItem {
  id: string;
  title: string;
  category: "Navigation" | "Mood Worlds" | "Quick Actions";
  shortcut?: string;
  icon: React.ReactNode;
  perform: () => void;
  keywords?: string[];
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Listen for Cmd+K / Ctrl+K and custom trigger event
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    }

    function handleCustomOpen() {
      setOpen(true);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("palette:open", handleCustomOpen);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("palette:open", handleCustomOpen);
    };
  }, [open]);

  // Focus input on open
  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Flip Light/Dark within the current colour palette and save it to this account (same as Settings > Appearance).
  const toggleTheme = () => {
    const root = document.documentElement;
    const nextTheme = root.dataset.mode === "dark" ? "light" : "dark";
    applyPalette(root.dataset.palette ?? DEFAULT_PALETTE, nextTheme);
    fetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme: nextTheme }) }).catch(() => undefined);
  };

  const commands = useMemo<CommandItem[]>(() => {
    const navItem = (title: string, path: string, icon: React.ReactNode, keywords?: string[]): CommandItem => ({
      id: `nav-${path}`,
      title,
      category: "Navigation",
      icon,
      keywords,
      perform: () => {
        router.push(path);
        setOpen(false);
      },
    });

    const items: CommandItem[] = [
      // Navigation
      navItem("Dashboard (Mood Worlds)", "/dashboard", <LayoutDashboard size={16} />, ["home", "art", "canvas", "visual"]),
      navItem("Fitness & Workouts", "/fitness", <Activity size={16} />, ["gym", "weight", "dexa", "health", "exercise"]),
      navItem("Banking & Accounts", "/banking", <CreditCard size={16} />, ["money", "cards", "loans", "checking", "savings", "net worth"]),
      navItem("Expenses & Spending", "/expenses", <DollarSign size={16} />, ["finance", "budget", "transactions"]),
      navItem("Calendar & Events", "/calendar", <Calendar size={16} />, ["schedule", "agenda"]),
      navItem("Contacts & Network", "/contacts", <Users size={16} />, ["family", "friends", "birthdays", "anniversaries"]),
      navItem("Dates & Deadlines", "/deadlines", <Clock size={16} />, ["due", "reminders"]),
      navItem("Habits & Routines", "/habits", <CheckSquare size={16} />, ["streak", "tracking"]),
      navItem("Notes & Ideas", "/notes", <FileText size={16} />, ["memos", "scratchpad"]),
      navItem("Tasks & To-Do", "/tasks", <CheckSquare size={16} />, ["todo", "list"]),
      navItem("Files & Documents", "/files", <Folder size={16} />, ["drive", "uploads", "photos"]),
      navItem("Identity & Legal", "/identity", <Shield size={16} />, ["passport", "visa", "ids"]),
      navItem("Trips & Travel", "/trips", <Plane size={16} />, ["map", "vacation", "flights"]),
      navItem("Password Vault", "/vault", <Key size={16} />, ["vaultwarden", "passwords", "credentials"]),
      navItem("Settings & Preferences", "/settings", <Settings size={16} />, ["theme", "profile", "admin", "icons", "export"]),

      // Quick Actions
      {
        id: "act-theme",
        title: "Toggle Light / Dark Theme",
        category: "Quick Actions",
        icon: <Moon size={16} />,
        shortcut: "T",
        keywords: ["dark", "light", "mode", "color"],
        perform: () => {
          toggleTheme();
          setOpen(false);
        },
      },
      {
        id: "act-replay",
        title: "Replay Dashboard Mood Intro",
        category: "Quick Actions",
        icon: <RotateCcw size={16} />,
        keywords: ["animation", "replay", "mood"],
        perform: () => {
          router.push("/dashboard");
          window.dispatchEvent(new Event("mood:replay"));
          setOpen(false);
        },
      },
      {
        id: "act-export",
        title: "Export All Dashboard Data (JSON)",
        category: "Quick Actions",
        icon: <Download size={16} />,
        keywords: ["backup", "download", "export"],
        perform: () => {
          window.location.href = "/api/settings/export";
          setOpen(false);
        },
      },

      // Mood Worlds Direct Jump
      ...WORLDS.map((w) => ({
        id: `mood-${w.id}`,
        title: `Switch World: ${w.title}`,
        category: "Mood Worlds" as const,
        icon: <Sparkles size={16} className="text-amber-400" />,
        keywords: ["mood", "visual", w.group.toLowerCase(), w.description.toLowerCase()],
        perform: () => {
          router.push("/dashboard");
          window.dispatchEvent(new CustomEvent("mood:switch", { detail: w.id }));
          setOpen(false);
        },
      })),
    ];

    return items;
  }, [router]);

  // Filter commands
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((cmd) => {
      if (cmd.title.toLowerCase().includes(q)) return true;
      if (cmd.category.toLowerCase().includes(q)) return true;
      if (cmd.keywords?.some((k) => k.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [commands, query]);

  // Group filtered results
  const grouped = useMemo(() => {
    const groups: { category: string; items: CommandItem[] }[] = [];
    const catMap = new Map<string, CommandItem[]>();
    for (const item of filtered) {
      if (!catMap.has(item.category)) catMap.set(item.category, []);
      catMap.get(item.category)!.push(item);
    }
    for (const [category, items] of catMap.entries()) {
      groups.push({ category, items });
    }
    return groups;
  }, [filtered]);

  // Keyboard navigation within filtered list
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % Math.max(1, filtered.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[activeIndex]) {
        filtered[activeIndex].perform();
      }
    }
  };

  if (!open) return null;

  let flatIndex = -1;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh] sm:p-6 sm:pt-[15vh]">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 bg-black/50 backdrop-blur-md"
        />

        {/* Floating Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -10 }}
          transition={{ type: "spring", damping: 28, stiffness: 350 }}
          className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-white/20 bg-surface/90 shadow-[0_24px_60px_rgba(0,0,0,0.35)] backdrop-blur-2xl"
        >
          {/* Search Header */}
          <div className="flex items-center gap-3 border-b border-white/15 px-4 py-3.5">
            <Search size={18} className="text-gray-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search pages, mood worlds, or type a command..."
              className="w-full bg-transparent text-sm font-medium outline-none placeholder:text-gray-400"
            />
            <kbd className="hidden sm:inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-mono font-medium text-gray-400">
              ESC
            </kbd>
          </div>

          {/* Results List */}
          <div className="max-h-[55vh] overflow-y-auto p-2 scrollbar-thin">
            {filtered.length === 0 ? (
              <p className="p-8 text-center text-xs text-gray-400">No results found for &ldquo;{query}&rdquo;</p>
            ) : (
              grouped.map((group) => (
                <div key={group.category} className="mb-2">
                  <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {group.category}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      flatIndex++;
                      const isCurrent = flatIndex === activeIndex;
                      const itemIdx = flatIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={item.perform}
                          onMouseEnter={() => setActiveIndex(itemIdx)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                            isCurrent
                              ? "bg-accent text-on-accent shadow-sm"
                              : "text-gray-700 hover:bg-white/15 dark:text-fg"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={isCurrent ? "text-white" : "text-gray-400"}>{item.icon}</span>
                            <span className="truncate">{item.title}</span>
                          </div>
                          {item.shortcut && (
                            <kbd
                              className={`rounded px-1.5 py-0.5 text-[9px] font-mono ${
                                isCurrent ? "bg-white/20 text-white" : "border border-white/20 bg-white/10 text-gray-400"
                              }`}
                            >
                              {item.shortcut}
                            </kbd>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer hints */}
          <div className="flex items-center justify-between border-t border-white/15 px-4 py-2.5 text-[11px] text-gray-400">
            <span className="flex items-center gap-2">
              <span>Use <kbd className="rounded border border-white/20 px-1 font-mono">↑</kbd> <kbd className="rounded border border-white/20 px-1 font-mono">↓</kbd> to navigate</span>
              <span><kbd className="rounded border border-white/20 px-1 font-mono">↵</kbd> to select</span>
            </span>
            <span className="font-mono text-[10px]">Personal Dashboard OS</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
