import type { WorldModule } from "../types";
import {
  drawLifelikeClouds,
  drawSoaringFlock,
  forestOn,
  glowAt,
  mkForest,
  mkLifelikeClouds,
  mkRidge,
  mkSoaringFlock,
  rays,
  ridge,
  skyFill,
  vgrad,
} from "../paint2d";
import { ease, lerp } from "../threeKit";

// Lifelike Peaceful Morning: sunrise over rolling misty hills, volumetric morning clouds
// with pink sunlight rims, atmospheric valley mist layers, wind-swayed pines,
// and a soaring flock gliding across the soft dawn sky.
const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const f1 = mkRidge(4);
    const f2 = mkRidge(5);
    const t1 = mkForest(Math.round(80 * quality) + 15, 0.7, 1.15);
    const t2 = mkForest(Math.round(90 * quality) + 15, 0.8, 1.25);
    const t3 = mkForest(Math.round(45 * quality), 1.0, 1.65, (x) => x < 0.28 || x > 0.72);

    const clouds = mkLifelikeClouds(Math.round(8 * quality), 0.08, 0.34);
    const flock = mkSoaringFlock(7);

    return {
      draw(t) {
        const { g, W, H } = s;
        const p = ease(t / 11);
        const sx = W * 0.64;
        const sy = lerp(H * 0.78, H * 0.32, p);

        skyFill(s, [
          [0, "#192244"],
          [0.4, "#6d598e"],
          [0.72, "#eb9a82"],
          [0.9, "#ffd39b"],
          [1, "#ffeed0"],
        ]);

        if (p > 0.05) {
          g.save();
          g.globalAlpha = (p - 0.05) * 0.5;
          skyFill(s, [
            [0, "#5584c6"],
            [0.48, "#a7c6e6"],
            [0.82, "#ffe0b8"],
            [1, "#fff3d4"],
          ]);
          g.restore();
        }

        g.save();
        g.globalCompositeOperation = "lighter";
        glowAt(s, sx, sy, Math.max(W, H) * 0.46, "255, 190, 120", 0.4);
        glowAt(s, sx, sy, H * 0.12, "255, 235, 185", 0.85);
        glowAt(s, sx, sy, H * 0.05, "255, 255, 245", 1.0);
        g.restore();

        rays(s, sx, sy, 16, "255, 220, 160", 0.032, t);

        drawLifelikeClouds(s, clouds, t * 0.45, "245, 210, 205", "255, 240, 225", 0.26, sx, sy);

        ridge(s, f1, H * 0.62, H * 0.06, "rgba(118, 102, 146, 0.92)");

        g.fillStyle = vgrad(
          s,
          [
            [0, "rgba(255, 230, 220, 0)"],
            [0.5, "rgba(255, 225, 215, 0.42)"],
            [1, "rgba(255, 230, 220, 0)"],
          ],
          H * 0.58,
          H * 0.74
        );
        g.fillRect(0, H * 0.58, W, H * 0.16);

        ridge(s, f2, H * 0.72, H * 0.045, "#52456e");
        forestOn(s, t1, f2, H * 0.72, H * 0.045, H * 0.075, "#52456e");

        g.fillStyle = vgrad(
          s,
          [
            [0, "rgba(255, 220, 210, 0)"],
            [0.5, "rgba(255, 215, 205, 0.35)"],
            [1, "rgba(255, 220, 210, 0)"],
          ],
          H * 0.7,
          H * 0.85
        );
        g.fillRect(0, H * 0.7, W, H * 0.15);

        ridge(s, null, H * 0.84, 0, "#282240");
        forestOn(s, t2, null, H * 0.84, 0, H * 0.11, "#282240");

        ridge(s, null, H * 0.95, 0, "#130f24");
        forestOn(s, t3, null, H * 0.96, 0, H * 0.25, "#130f24");

        drawSoaringFlock(s, flock, t, "rgba(42, 32, 58, 0.86)");
      },
    };
  },
};

export default world;
