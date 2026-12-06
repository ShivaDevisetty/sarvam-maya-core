"use client";

import { forwardRef, type CSSProperties, type SVGAttributes } from "react";
import { useDisplay } from "@/components/DisplayProvider";
import type { IconName } from "./iconRegistry";
import { MODULE_HUES, SOLAR_SPRITES, SOLAR_SYMBOL, type IconStyle, type SolarId } from "./solarIcons";

// Every interface icon is a Solar icon (ADR 0030), drawn from the sprite of the account's style (Settings › Appearance ›
// Icon style; public/icons/solar/, made by scripts/make-solar-icons.mjs). Nothing is fetched from anywhere else and no
// icon art ships in JavaScript: <use> points into the sprite, which the browser caches. The colour is currentColor;
// Solar's duotone parts keep their own opacity.
// iconStyle draws one style whatever the account's is (Settings' preview).
type SolarSvgProps = Omit<SVGAttributes<SVGSVGElement>, "ref"> & { icon: SolarId; size?: number | string; module?: boolean; iconStyle?: IconStyle };

export const SolarSvg = forwardRef<SVGSVGElement, SolarSvgProps>(function SolarSvg({ icon, size = 18, module = false, iconStyle: chosen, className = "", style, ...rest }, ref) {
  const display = useDisplay();
  const iconStyle = chosen ?? display.iconStyle;
  const label = rest["aria-label"];
  const a11y = label ? { role: "img" } : { "aria-hidden": true as const, focusable: "false" as const };
  // A place in the app (navigation): Icon colour gives it its module's hue (Colorful) or the accent (Theme adaptive).
  const hue = module ? MODULE_HUES[icon] : undefined;
  const mod = hue === undefined ? undefined : ({ ...style, "--icon-mod": `var(--mod-${hue})` } as CSSProperties);
  return (
    <svg ref={ref} viewBox="0 0 24 24" width={size} height={size} fill="currentColor" data-icon={icon} {...a11y} {...rest}
      className={`sicon shrink-0 ${hue === undefined ? "" : "sicon-mod"} ${className}`} style={mod ?? style}>
      <use href={`${SOLAR_SPRITES[iconStyle]}#${symbolOf(icon)}`} />
    </svg>
  );
});

// A name cast from data (a destination, a saved favourite) that the registry doesn't have draws "more", never nothing.
function symbolOf(icon: string): string {
  const symbol = SOLAR_SYMBOL[icon as SolarId];
  if (symbol) return symbol;
  if (process.env.NODE_ENV !== "production") console.warn(`AppIcon: "${icon}" isn't in solar.registry.json`);
  return SOLAR_SYMBOL.more;
}

type AppIconProps = {
  name: IconName;
  size?: number;
  className?: string;
  /** A place in the app (navigation): coloured by Settings › Appearance › Icon colour. */
  module?: boolean;
  // Decorative by default. Pass a label for an icon that carries meaning on its own.
  "aria-label"?: string;
};

export function AppIcon({ name, size = 18, className = "", module = false, "aria-label": label }: AppIconProps) {
  return <SolarSvg icon={name} size={size} className={className} module={module} aria-label={label} />;
}
