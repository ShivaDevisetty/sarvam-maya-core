"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { DEFAULT_ICONS, RIVE_ICONS, THREE_D_ICONS, type IconName } from "./iconRegistry";
import { MATERIAL_ICONS } from "./materialIcons";
import { DUO_ICONS } from "./duoIcons";
import { DuoSvg } from "./duoSvg";
import { useIconTheme } from "./IconProvider";

const RiveIcon = dynamic(() => import("./RiveIcon"), { ssr: false });

type AppIconProps = {
  name: IconName;
  size?: number;
  className?: string;
  // Decorative by default. Pass a label for an icon that carries meaning on its own.
  "aria-label"?: string;
};

// The one place an icon style is chosen. Order: the selected style's version of `name` (Two-colour is the default),
// else Cashew's Material rounded icon. A style asset that fails to load also drops back to it, so nothing ever renders broken.
export function AppIcon({ name, size = 18, className = "", "aria-label": label }: AppIconProps) {
  const { theme } = useIconTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const onFail = useCallback(() => setFailed(`${theme}:${name}`), [theme, name]);
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  const usable = failed !== `${theme}:${name}`;

  const slug = theme === "3d" ? THREE_D_ICONS[name] : undefined;
  if (slug && usable) {
    // eslint-disable-next-line @next/next/no-img-element -- tiny pre-sized static asset; next/image would add server work
    // The ref catches an image that already failed before hydration, when React never saw its error event.
    const checkLoaded = (img: HTMLImageElement | null) => { if (img?.complete && img.naturalWidth === 0) onFail(); };
    return <img ref={checkLoaded} src={`/icons/3d/${slug}.webp`} width={size} height={size} loading="lazy" decoding="async" alt={label ?? ""} onError={onFail} className={`shrink-0 object-contain ${className}`} {...(label ? {} : { "aria-hidden": true })} />;
  }

  const rive = theme === "rive" ? RIVE_ICONS[name] : undefined;
  if (rive && usable) {
    return <span className={`inline-flex shrink-0 ${className}`} {...a11y}><RiveIcon artboard={rive.artboard} stateMachine={rive.stateMachine} size={size} onFail={onFail} /></span>;
  }

  // Two-colour (the default): Lucide's line art, outline in the text colour and details in the accent (globals.css .duo).
  const duo = theme === "default" ? DUO_ICONS[DEFAULT_ICONS[name]?.displayName ?? ""] : undefined;
  if (duo) return <DuoSvg markup={duo} size={size} className={className} {...a11y} />;

  if (theme === "lucide") {
    const Icon = DEFAULT_ICONS[name] ?? DEFAULT_ICONS.more;
    return <Icon size={size} className={`shrink-0 ${className}`} {...a11y} />;
  }
  // Static markup from materialIcons.ts (generated from Google's SVGs), never user input.
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={`shrink-0 ${className}`} {...a11y} dangerouslySetInnerHTML={{ __html: MATERIAL_ICONS[name] ?? MATERIAL_ICONS.more }} />;
}
