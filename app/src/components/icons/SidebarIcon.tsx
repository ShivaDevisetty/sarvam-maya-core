import { AppIcon } from "./AppIcon";
import type { IconName } from "./iconRegistry";
import s from "./sidebarIcon.module.css";

// Sidebar: the plain line icon (AppIcon, follows Settings › Appearance › Icons) with its own small hover motion.
const MOTION: Partial<Record<IconName, string>> = {
  dashboard: "dashboard", home: "home", health: "health", tracker: "tracker", money: "money", family: "family",
  "used-repos": "repos", vault: "vault", settings: "settings",
};

export function SidebarIcon({ name, size = 18, className = "" }: { name: IconName; size?: number; className?: string }) {
  return <span className={`${s.icon} ${s[MOTION[name] ?? "other"]} ${className}`}><AppIcon name={name} size={size} /></span>;
}
