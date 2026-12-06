import { SOLAR_IDS, type SolarId } from "./solarIcons";

// Semantic names the app uses. Code asks for a concept (<AppIcon name="wallet" />), never a specific library. The
// names and the Solar icon each draws are in solar.registry.json, shared with the Flutter app (ADR 0030); add a name
// there and run scripts/make-solar-icons.mjs.
export const ICON_NAMES = SOLAR_IDS;
export type IconName = SolarId;
