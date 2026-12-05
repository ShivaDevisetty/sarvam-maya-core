import { DEFAULT_ICONS, type IconName } from "./iconRegistry";
import { MATERIAL_ICONS } from "./roundedIcons";
import { DUO_ICONS } from "./duoIcons";
import { DuoSvg } from "./duoSvg";

type AppIconProps = {
  name: IconName;
  size?: number;
  className?: string;
  // Decorative by default. Pass a label for an icon that carries meaning on its own.
  "aria-label"?: string;
};

// Every interface icon is Two-colour (the only style since 28 Nov 2026): Lucide's line art, outline in the text colour
// and details in the accent (globals.css .duo). A name with no Two-colour drawing uses its Rounded icon.
export function AppIcon({ name, size = 18, className = "", "aria-label": label }: AppIconProps) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  const duo = DUO_ICONS[DEFAULT_ICONS[name]?.displayName ?? ""];
  if (duo) return <DuoSvg markup={duo} size={size} className={className} data-icon={name} {...a11y} />;
  // Static markup from roundedIcons.ts (generated from Google's SVGs), never user input.
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={`shrink-0 ${className}`} data-icon={name} {...a11y} dangerouslySetInnerHTML={{ __html: MATERIAL_ICONS[name] ?? MATERIAL_ICONS.more }} />;
}
