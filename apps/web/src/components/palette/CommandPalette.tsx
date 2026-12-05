"use client";
import { AppIcon } from "@/components/icons/AppIcon";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  CheckSquare,
  DollarSign,
  Download,
  FileText,
  Folder,
  HardDrive,
  Info,
  Key,
  Moon,
  NotebookPen,
  Plane,
  RotateCcw,
  Scale,
  Search,
  Settings,
  X,
} from "@/components/icons/lucide";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { roleCanOpen } from "@/lib/admins";
import { destinationById } from "@/lib/destinations";
import type { IconName } from "@/components/icons/iconRegistry";
import type { UserRole } from "@/lib/auth";
import { formatMoney } from "@/lib/expensesClient";
import { dateLocale } from "@/lib/displayState";
import { describeWhen, parseQuickAdd, ymd } from "@/lib/quickAdd";
import { SUPPORT_HREF, type SearchGroup } from "@/lib/searchCore";
import { toggleSavedTheme } from "@/theme/applyPalette";
import { EASE_OUT } from "@/lib/motion";

interface CommandItem {
  id: string;
  title: string;
  category: string; // "Quick add", "Navigation", "Quick Actions", or a record group's label (Transactions, Vault...)
  shortcut?: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  icon: React.ReactNode;
  perform: () => void;
  keywords?: string[];
  route?: string; // the page it opens: anything this role can't open is left off the list
}

export function CommandPalette({ role }: { role: UserRole }) {
  const [open, setOpen] = useState(false);
  const [showCheatSheet, setShowCheatSheet] = useState(false);
  const [query, setQuery] = useState("");
  const seed = useRef("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [records, setRecords] = useState<{ q: string; groups: SearchGroup[] }>({ q: "", groups: [] });
  const [searching, setSearching] = useState(false);
  const [tooMany, setTooMany] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Ctrl+K (and the Mac's own modifier) or "/" outside a text field opens it; "?" shows the cheat sheet.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "") || !!target?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "/" && !typing && !open) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Escape") {
        if (showCheatSheet) {
          setShowCheatSheet(false);
        } else if (open) {
          setOpen(false);
        }
      } else if (e.key === "?" && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setOpen(true);
        setShowCheatSheet((s) => !s);
      }
    }

    // Other places open it with words already typed (Home's transaction search, the top bar's search field).
    function handleCustomOpen(event: Event) {
      const words = (event as CustomEvent<unknown>).detail;
      seed.current = typeof words === "string" ? words.slice(0, 200) : "";
      setOpen(true);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("palette:open", handleCustomOpen);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("palette:open", handleCustomOpen);
    };
  }, [open, showCheatSheet]);

  // Focus input on open
  useEffect(() => {
    if (open) {
      setQuery(seed.current);
      seed.current = "";
      setActiveIndex(0);
      setNotice(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Flip Light/Dark and save it to this account (theme/applyPalette.ts; the rail's button does the same).
  const toggleTheme = toggleSavedTheme;

  const commands = useMemo<CommandItem[]>(() => {
    const navItem = (title: string, path: string, icon: React.ReactNode, keywords?: string[]): CommandItem => ({
      id: `nav-${path}`,
      title,
      category: "Navigation",
      icon,
      keywords,
      route: path,
      perform: () => {
        router.push(path);
        setOpen(false);
      },
    });

    const dest = (id: string, keywords: string[]) => {
      const d = destinationById(id)!;
      return navItem(d.label, d.route, <AppIcon name={d.icon as IconName} size={16} />, keywords);
    };

    const items: CommandItem[] = [
      // Navigation
      // The pages' names, routes and icons come from lib/destinations.ts (ADR 0029, one list for every navigation
      // surface); the search words are the palette's own.
      dest("dashboard", ["dashboard", "video", "wallpaper", "visual"]),
      dest("calendar", ["schedule", "agenda", "events"]),
      dest("tasks", ["tasks", "todo", "list", "today", "scheduled", "deadlines", "dates & deadlines", "due", "reminders"]),
      dest("notes", ["notes & ideas", "memos", "scratchpad"]),
      dest("fitness", ["workouts", "gym", "weight", "dexa", "body scans", "health", "exercise"]),
      dest("journey", ["life odyssey", "profile", "resume", "cv", "milestones", "career", "education", "dream home", "gold", "goals", "horizons"]),
      dest("budget", ["cashflow", "budget", "spending", "expenses", "finance", "transactions", "subscriptions", "bills", "loans", "accounts"]),
      dest("banking", ["wealth", "net worth", "banking & accounts", "banking", "money", "cards", "loans", "checking", "savings"]),
      dest("trips", ["trips", "bucket list", "map", "vacation", "flights"]),
      dest("files", ["drive", "uploads", "photos", "documents"]),
      dest("identity", ["identity & legal", "identity", "passport", "visa", "ids"]),
      navItem("Password Vault", "/vault", <Key size={16} />, ["vault", "passwords", "credentials", "cyberark"]),
      navItem("Data Migration Hub", "/settings?section=data#migration", <HardDrive size={16} />, ["migration", "data", "csv", "import", "statement", "export", "backup"]),
      navItem("Settings", "/settings", <Settings size={16} />, ["preferences", "theme", "profile", "users", "access", "icons", "export"]),
      navItem("Credits", "/settings?section=credits", <Folder size={16} />, ["used repos", "open source", "attribution"]),
      ...(role === "MEMBER" ? [navItem("Account", "/account", <Key size={16} />, ["password", "profile", "sign in"])] : []),

      // Global Action Shortcuts
      {
        id: "act-new-expense",
        title: "> New Expense",
        category: "Quick Actions",
        icon: <DollarSign size={16} />,
        shortcut: "E",
        keywords: ["expense", "transaction", "add", "money", "spending", "receipt"],
        perform: () => {
          router.push("/budget?action=new");
          window.dispatchEvent(new CustomEvent("expense:new"));
          setOpen(false);
        },
      },
      {
        id: "act-new-vault",
        title: "> Add Password",
        category: "Quick Actions",
        icon: <Key size={16} />,
        shortcut: "P",
        route: "/vault",
        keywords: ["password", "vault", "credential", "secret", "login"],
        perform: () => {
          router.push("/vault?action=new");
          window.dispatchEvent(new CustomEvent("vault:new"));
          setOpen(false);
        },
      },
      {
        id: "act-new-weight",
        title: "> Log Weigh-in",
        category: "Quick Actions",
        icon: <Scale size={16} />,
        shortcut: "W",
        keywords: ["weight", "fitness", "weigh-in", "body fat", "scale"],
        perform: () => {
          router.push("/fitness?action=weight");
          window.dispatchEvent(new CustomEvent("fitness:weight"));
          setOpen(false);
        },
      },
      {
        id: "act-new-note",
        title: "> Add Note",
        category: "Quick Actions",
        icon: <NotebookPen size={16} />,
        shortcut: "N",
        keywords: ["note", "fitness note", "workout", "journal", "memo"],
        perform: () => {
          router.push("/fitness?action=note");
          window.dispatchEvent(new CustomEvent("fitness:note"));
          setOpen(false);
        },
      },
      {
        id: "act-new-trip",
        title: "> Plan Trip",
        category: "Quick Actions",
        icon: <Plane size={16} />,
        shortcut: "R",
        route: "/trips",
        keywords: ["plan trip", "travel", "vacation", "flight", "destination", "itinerary"],
        perform: () => {
          router.push("/trips?action=plan");
          window.dispatchEvent(new CustomEvent("trip:plan"));
          setOpen(false);
        },
      },
      {
        id: "act-cheat-sheet",
        title: "Keyboard Shortcuts Cheat Sheet",
        category: "Quick Actions",
        icon: <Info size={16} />,
        shortcut: "?",
        keywords: ["keyboard", "shortcuts", "hotkeys", "cheat sheet", "help"],
        perform: () => {
          setShowCheatSheet(true);
        },
      },

      // Other Quick Actions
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
        title: "Replay the Home video",
        category: "Quick Actions",
        icon: <RotateCcw size={16} />,
        route: "/files", // videos come from Files, which only the admin has
        keywords: ["video", "replay", "restart", "home"],
        perform: () => {
          router.push("/dashboard");
          window.dispatchEvent(new Event("mood:replay"));
          setOpen(false);
        },
      },
      {
        id: "act-export",
        title: "Export everything (Data & Storage)",
        category: "Quick Actions",
        icon: <Download size={16} />,
        route: "/settings",
        keywords: ["backup", "download", "export"],
        perform: () => {
          window.location.href = "/settings?section=data#export";
          setOpen(false);
        },
      },
    ];

    return items.filter((item) => !item.route || roleCanOpen(role, item.route));
  }, [router, role]);

  // Quick add (chrono-node): "dentist tomorrow 4pm" offers a task, an event and a deadline with that date.
  const quick = useMemo<CommandItem[]>(() => {
    const parsed = query.trim().length > 2 ? parseQuickAdd(query) : null;
    if (!parsed?.date || role === "MEMBER") return []; // tasks and events are the admin's
    const when = describeWhen(parsed);
    const create = async (what: string, url: string, body: Record<string, unknown>) => {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
      setNotice(response?.ok ? { text: `Added ${what} "${parsed.title}" · ${when}`, ok: true } : { text: response?.status === 401 || response?.status === 403 ? `You can't add ${what}s` : `Couldn't add the ${what}`, ok: false });
      if (response?.ok) { setQuery(""); window.dispatchEvent(new CustomEvent("quickadd:created", { detail: what })); }
    };
    const start = parsed.date;
    const end = new Date(start.getTime() + 3600000);
    return [
      { id: "qa-task", title: `Add task: ${parsed.title} · ${when}${parsed.important ? " · important" : ""}`, category: "Quick add", icon: <CheckSquare size={16} />, perform: () => create("task", "/api/tasks", { title: parsed.title, dueDate: ymd(start), reminderAt: parsed.hasTime ? start.toISOString() : null, important: parsed.important }) },
      { id: "qa-event", title: `Add event: ${parsed.title} · ${parsed.hasTime ? when : `${when}, all day`}`, category: "Quick add", icon: <Calendar size={16} />, perform: () => create("event", "/api/calendar", parsed.hasTime ? { title: parsed.title, startsAt: start.toISOString(), endsAt: end.toISOString() } : { title: parsed.title, startsAt: start.toISOString(), allDay: true }) },
    ];
  }, [query, role]);

  // The account's own records (GET /api/search), 200 ms after typing stops; an answer to older text is dropped.
  const typed = query.trim();
  useEffect(() => {
    if (Array.from(typed).length < 2) { setSearching(false); setTooMany(""); return; }
    const request = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(Array.from(typed).slice(0, 60).join(""))}`, { signal: request.signal })
        .then(async (res) => { const data = res.ok ? await res.json() : await res.json().catch(() => ({})); setTooMany(res.status === 429 ? String(data.error ?? "") : ""); return res.ok ? data : { groups: [] }; })
        .then((data: { groups?: SearchGroup[] }) => { setRecords({ q: typed, groups: Array.isArray(data.groups) ? data.groups : [] }); setSearching(false); })
        .catch(() => { if (!request.signal.aborted) { setSearching(false); setTooMany(""); } }); // offline: the modules and actions stay
    }, 200);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [typed]);

  // Records as palette rows, below the instant matches so those never move. Money rows wear the brand's logo. While the
  // answer to longer text is on its way, the last answer's rows that still match stay, so the groups don't blink.
  const recordItems = useMemo<CommandItem[]>(() => {
    const lower = typed.toLowerCase();
    const fresh = records.q === typed;
    if (!fresh && !(records.q && lower.startsWith(records.q.toLowerCase()))) return [];
    const glyph: Record<string, React.ReactNode> = { notes: <FileText size={16} />, trips: <Plane size={16} />, calendar: <Calendar size={16} />, vault: <Key size={16} /> };
    const money = new Set(["transactions", "accounts", "bills"]);
    const fits = (item: SearchGroup["items"][number]) => fresh || `${item.title} ${item.subtitle ?? ""}`.toLowerCase().includes(lower);
    return records.groups.flatMap((group) => group.items.filter(fits).map((item): CommandItem => {
      // Events are moments (shown in this browser's time zone); the rest are calendar days stored at UTC midnight.
      const when = item.date ? new Date(item.date).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric", timeZone: group.module === "calendar" ? undefined : "UTC" }) : "";
      return {
        id: `rec-${group.module}-${item.id}`,
        title: item.title,
        category: group.label,
        subtitle: [item.subtitle, when, item.badge].filter(Boolean).join(" · "),
        trailing: item.amount !== undefined ? formatMoney(item.amount, item.currency) : undefined,
        icon: money.has(group.module) || item.domain ? <MerchantAvatar name={item.title} domain={item.domain} size={28} /> : glyph[group.module] ?? <Search size={16} />,
        perform: () => {
          const ticket = item.href.match(SUPPORT_HREF);
          if (ticket) window.dispatchEvent(new CustomEvent("support:open", { detail: decodeURIComponent(ticket[1]) }));
          // Pages read the month, tab or day they need when they load, so a result on the page that's already open
          // loads it afresh instead of a client-side navigation that wouldn't remount it.
          else if (new URL(item.href, window.location.origin).pathname === window.location.pathname) window.location.assign(item.href);
          else router.push(item.href);
          setOpen(false);
        },
      };
    }));
  }, [records, typed, router]);

  // Filter commands
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return [...quick, ...commands.filter((cmd) => {
      if (cmd.title.toLowerCase().includes(q)) return true;
      if (cmd.category.toLowerCase().includes(q)) return true;
      if (cmd.keywords?.some((k) => k.toLowerCase().includes(q))) return true;
      return false;
    }), ...recordItems];
  }, [commands, query, quick, recordItems]);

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

  // Arrow keys keep the highlighted row in view in a long list.
  useEffect(() => {
    if (open) document.querySelector(`[data-palette-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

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
          // Opened from the keyboard many times a day: a quick acknowledgement, not travel (M18).
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1, transition: { duration: 0.12, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: 0.1, ease: EASE_OUT } }}
          className="relative w-full max-w-xl overflow-hidden rounded-3xl liquid-glass"
        >
          {/* Search bar: back arrow on phones, search icon on laptops, clear once something is typed. */}
          <div className="flex items-center gap-2 border-b border-white/15 px-2 py-2 sm:px-4 sm:py-3">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-fg hover:bg-surface-muted sm:hidden"><ArrowLeft size={20} /></button>
            <Search size={18} className="hidden shrink-0 text-muted sm:block" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search, or add: “dentist tomorrow 4pm”, “pay rent by Oct 5 !”"
              aria-label="Search everything or quick add"
              className="w-full min-w-0 bg-transparent text-base font-medium outline-none placeholder:text-muted sm:text-sm"
            />
            {query && (
              <button type="button" onClick={() => { setQuery(""); setActiveIndex(0); inputRef.current?.focus(); }} aria-label="Clear search" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-fg"><X size={18} /></button>
            )}
          </div>
          <p role="status" aria-live="polite" className="sr-only">{searching ? "Searching your records" : tooMany}</p>

          {notice && <p role="status" className={`border-b border-white/15 px-4 py-2 text-xs font-medium ${notice.ok ? "text-income" : "text-danger"}`}>{notice.text}</p>}

          {/* Results List or Cheat Sheet */}
          {showCheatSheet ? (
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-fg">Keyboard Shortcuts & Launcher</h3>
                  <p className="text-[11px] text-muted">Universal shortcuts accessible anywhere in Sarvix Core</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCheatSheet(false)}
                  className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-muted hover:text-fg hover:bg-white/20 transition-colors"
                >
                  Back to search
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-muted font-medium">Search everything</span>
                  <kbd className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] text-fg">Ctrl+K or /</kbd>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-muted font-medium">Shortcuts Cheat Sheet</span>
                  <kbd className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] text-fg">?</kbd>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-muted font-medium">New Expense</span>
                  <kbd className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] text-fg">E</kbd>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-muted font-medium">Add Password</span>
                  <kbd className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] text-fg">P</kbd>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-muted font-medium">Log Weigh-in</span>
                  <kbd className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] text-fg">W</kbd>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-muted font-medium">Add Fitness Note</span>
                  <kbd className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] text-fg">N</kbd>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-muted font-medium">Plan Trip</span>
                  <kbd className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] text-fg">R</kbd>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-muted font-medium">Toggle Theme</span>
                  <kbd className="rounded bg-white/15 px-2 py-0.5 font-mono text-[10px] text-fg">T</kbd>
                </div>
              </div>
            </div>
          ) : (
            <div className="max-h-[55vh] overflow-y-auto p-2 scrollbar-thin">
              {tooMany && filtered.length > 0 && <p className="px-3 py-2 text-xs text-muted">Your records weren&apos;t searched. {tooMany}</p>}
              {filtered.length === 0 ? (
                <p className="p-8 text-center text-xs text-muted">{searching ? "Searching…" : tooMany || <>No results found for &ldquo;{query}&rdquo;</>}</p>
              ) : (
                grouped.map((group) => (
                  <div key={group.category} className="mb-2">
                    <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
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
                            data-palette-index={itemIdx}
                            title={item.subtitle ? `${item.title} · ${item.subtitle}` : item.title}
                            type="button"
                            onClick={item.perform}
                            onMouseEnter={() => setActiveIndex(itemIdx)}
                            className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-start text-xs font-medium transition-colors ${
                              isCurrent
                                ? "bg-accent text-on-accent shadow-sm"
                                : "text-fg hover:bg-white/15"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className={`grid w-7 shrink-0 place-items-center ${isCurrent ? "text-white" : "text-muted"}`}>{item.icon}</span>
                              <span className="min-w-0">
                                <span className="block truncate">{item.title}</span>
                                {item.subtitle && <span className={`block truncate text-[11px] font-normal ${isCurrent ? "text-on-accent/80" : "text-muted"}`}>{item.subtitle}</span>}
                              </span>
                            </div>
                            {item.trailing && <span className="ms-3 shrink-0 tabular-nums">{item.trailing}</span>}
                            {item.shortcut && (
                              <kbd
                                className={`rounded px-1.5 py-0.5 text-[9px] font-mono ${
                                  isCurrent ? "bg-white/20 text-white" : "border border-white/20 bg-white/10 text-muted"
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
          )}

          {/* Footer hints */}
          <div className="flex items-center justify-between border-t border-white/15 px-4 py-2.5 text-[11px] text-muted">
            <span className="flex items-center gap-2">
              <span>Use <kbd className="rounded border border-white/20 px-1 font-mono">↑</kbd> <kbd className="rounded border border-white/20 px-1 font-mono">↓</kbd> to navigate</span>
              <span><kbd className="rounded border border-white/20 px-1 font-mono">↵</kbd> to select</span>
            </span>
            <button
              type="button"
              onClick={() => setShowCheatSheet((s) => !s)}
              className="hover:text-fg transition-colors flex items-center gap-1 font-mono text-[10px]"
            >
              <kbd className="rounded border border-white/20 px-1 font-mono">?</kbd>
              <span>{showCheatSheet ? "hide cheat sheet" : "cheat sheet"}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
