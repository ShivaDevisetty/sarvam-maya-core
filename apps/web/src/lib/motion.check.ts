// npm run check:motion: the web's motion tokens (lib/motion.ts DUR, SPRING) and the Flutter client's Motion class
// (apps/mobile/lib/theme/tokens.dart) are the same values (ADR 0029, M14), and each sits inside the master prompt's range.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DUR, SPRING } from "./motion";

const dart = readFileSync(path.resolve(__dirname, "../../../mobile/lib/theme/tokens.dart"), "utf8");
const ms = (name: string) => {
  const m = dart.match(new RegExp(`\\b${name}Ms = (\\d+)`));
  assert.ok(m, `tokens.dart no longer declares ${name}Ms the way this check reads it`);
  return Number(m[1]);
};
for (const key of ["press", "icon", "tab", "route", "popover", "dialog", "dialogExit", "sheet", "drawer", "shared", "stagger"] as const) {
  assert.equal(ms(key), DUR[key], `Motion.${key}Ms (${ms(key)}) differs from the web's DUR.${key} (${DUR[key]})`);
}
const spring = dart.match(/spring = SpringDescription\(mass: (\d+), stiffness: (\d+), damping: (\d+)\)/);
assert.ok(spring, "tokens.dart no longer declares Motion.spring the way this check reads it");
assert.deepEqual(spring.slice(1).map(Number), [SPRING.mass, SPRING.stiffness, SPRING.damping], "Motion.spring differs from the web's SPRING");
// Critically damped, so nothing wobbles (the light overshoot is kept for rare moments only).
assert.ok(Math.abs(SPRING.damping - 2 * Math.sqrt(SPRING.stiffness * SPRING.mass)) < 1, "SPRING is no longer critically damped");

// The master prompt's starting ranges (§8).
const RANGES: [keyof typeof DUR, number, number][] = [["press", 80, 120], ["icon", 120, 180], ["hover", 120, 150], ["tab", 180, 220], ["route", 220, 280], ["popover", 150, 200], ["dialog", 200, 260], ["sheet", 250, 320], ["drawer", 250, 300], ["shared", 280, 400], ["stagger", 30, 40]];
for (const [key, lo, hi] of RANGES) assert.ok(DUR[key] >= lo && DUR[key] <= hi, `DUR.${key} ${DUR[key]} ms is outside ${lo}–${hi}`);
assert.ok(DUR.dialogExit < DUR.dialog, "a dialog should leave faster than it arrives");

console.log(`motion: ${RANGES.length} web tokens inside their ranges and the same in the Flutter client; the spring is critically damped`);
