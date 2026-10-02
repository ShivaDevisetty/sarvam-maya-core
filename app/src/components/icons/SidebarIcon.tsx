import { AppIcon } from "./AppIcon";
import type { IconName } from "./iconRegistry";
import s from "./sidebarIcon.module.css";

// Sidebar: the plain line icon (AppIcon, follows Settings › Appearance › Icons) with its own small hover motion.
// Each module reuses one of the motions in sidebarIcon.module.css (lift, bounce, pulse, spin, swing, flip, sway).
const MOTION: Partial<Record<IconName, string>> = {
  home: "home", calendar: "vault", tasks: "dashboard", clock: "tracker", notes: "repos", fitness: "vault", habits: "tracker",
  expenses: "money", bank: "home", family: "family", trips: "home", files: "repos", identity: "dashboard", vault: "vault", settings: "settings",
};

export function SidebarIcon({ name, size = 18, className = "" }: { name: IconName; size?: number; className?: string }) {
  return <span className={`${s.icon} ${s[MOTION[name] ?? "other"]} ${className}`}><AppIcon name={name} size={size} /></span>;
}
