import { CalendarDays, Cake, Cat, CirclePlay, Dumbbell, BriefcaseBusiness } from "lucide-react";
import { motion } from "framer-motion";

type EventLike = { id: string; title: string; startsAt: string; endsAt: string | null; color: string; icon: string; allDay: boolean; location: string | null; category: string | null; };
const colors: Record<string, string> = { lavender: "bg-violet-100 text-violet-800", mint: "bg-emerald-100 text-emerald-800", peach: "bg-orange-100 text-orange-800", periwinkle: "bg-indigo-100 text-indigo-800" };
const icons: Record<string, typeof CalendarDays> = { cake: Cake, cat: Cat, play: CirclePlay, activity: Dumbbell, briefcase: BriefcaseBusiness, calendar: CalendarDays };
export function EventTile({ event, onClick }: { event: EventLike; onClick: () => void }) { const Icon = icons[event.icon] || CalendarDays; return <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={onClick} className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left ${colors[event.color] || colors.lavender}`}><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/60"><Icon size={17} /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{event.title}</span><span className="mt-1 block text-xs opacity-75">{event.allDay ? "All day" : formatTime(event.startsAt)}{event.category ? ` · ${event.category}` : ""}</span></span></motion.button>; }
function formatTime(value: string) { return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
