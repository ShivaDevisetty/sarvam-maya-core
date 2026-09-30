import type { WorldModule } from "../types";
import {
  drawAlpineMountain,
  drawLifelikeClouds,
  drawSoaringFlock,
  glowAt,
  mkAlpineRidge,
  mkForest,
  mkLifelikeClouds,
  mkRidge,
  mkSoaringFlock,
  pine,
  rays,
  ridge,
  skyFill,
  vgrad,
} from "../paint2d";
import { ease, lerp } from "../threeKit";

// Lifelike alpine sunrise: procedural fractal mountain pinnacles with alpenglow highlights,
// volumetric valley cloud inversion layers that roll like gentle waves, crepuscular sunbeams,
// and aerodynamic eagles soaring and banking on thermal updrafts.
const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const alpinePeak = mkAlpineRidge(1.42);
    const midAlpine = mkAlpineRidge(2.87);
    const valleyRidge = mkRidge(4);
    const foreRidge = mkRidge(3);

    const pines = mkForest(Math.round(45 * quality), 0.7, 1.3);
    const cloudInversion = mkLifelikeClouds(Math.round(12 * quality), 0.62, 0.74);
    const highClouds = mkLifelikeClouds(Math.round(6 * quality), 0.12, 0.32);
    const eagles = mkSoaringFlock(4);

    return {
      draw(t) {
        const { g, W, H } = s;
        const p = ease(t / 12);
        const sx = W * 0.52;
        const sy = lerp(H * 0.54, H * 0.22, p);

        // Dynamic atmospheric sunrise gradient
        skyFill(s, [
          [0, "#141c3a"],
          [0.38, "#634778"],
          [0.68, "#e68466"],
          [0.88, "#ffbe82"],
          [1, "#ffdfad"],
        ]);

        // Daylight transition wash as sun rises
        if (p > 0.1) {
          g.save();
          g.globalAlpha = (p - 0.1) * 0.42;
          skyFill(s, [
            [0, "#3e6fa3"],
            [0.55, "#a9c6e8"],
            [0.85, "#ffdcb0"],
            [1, "#fff2d6"],
          ]);
          g.restore();
        }

        // Radiant sun core and atmospheric scattering
        g.save();
        g.globalCompositeOperation = "lighter";
        glowAt(s, sx, sy, Math.max(W, H) * 0.48, "255, 175, 110", 0.42);
        glowAt(s, sx, sy, H * 0.12, "255, 235, 195", 0.85);
        glowAt(s, sx, sy, H * 0.045, "255, 255, 245", 1.0);
        g.restore();

        // Volumetric crepuscular light shafts
        rays(s, sx, sy, 18, "255, 220, 165", 0.035, t);

        // High cirrus/altocumulus clouds
        drawLifelikeClouds(s, highClouds, t * 0.4, "250, 180, 170", "255, 240, 220", 0.26, sx, sy);

        // Deep Alpine Mountain Peak (Majestic background range with snow & alpenglow)
        drawAlpineMountain(
          s,
          alpinePeak,
          H * 0.78,
          H * 0.48,
          "#5e4c75",
          "rgba(255, 175, 135, 0.45)",
          "rgba(255, 244, 238, 0.94)",
          "rgba(38, 28, 54, 0.65)"
        );

        // Midground alpine ridgeline with atmospheric depth
        drawAlpineMountain(
          s,
          midAlpine,
          H * 0.84,
          H * 0.32,
          "#483861",
          "rgba(255, 160, 120, 0.35)",
          "rgba(240, 225, 225, 0.75)",
          "rgba(28, 20, 42, 0.7)"
        );

        // Valley Cloud Inversion ("Sea of Clouds") gently rolling between mountain ranges
        drawLifelikeClouds(
          s,
          cloudInversion,
          t * 0.5,
          "235, 195, 190",
          "255, 235, 215",
          0.38,
          sx,
          sy
        );

        // Valley mist layer
        g.fillStyle = vgrad(
          s,
          [
            [0, "rgba(255, 225, 205, 0)"],
            [0.5, "rgba(255, 220, 195, 0.35)"],
            [1, "rgba(255, 225, 205, 0)"],
          ],
          H * 0.64,
          H * 0.78
        );
        g.fillRect(0, H * 0.64, W, H * 0.14);

        // Foreground wooded ridges with atmospheric perspective
        ridge(s, valleyRidge, H * 0.82, H * 0.045, "#2d2348");
        for (const tr of pines) {
          const px = tr.x * W;
          const py = H * 0.82 - valleyRidge(tr.x * 3) * H * 0.045 + 4;
          pine(s, px, py, tr.h * H * 0.08, "#241b3c");
        }

        // Nearest dark silhouette ridge
        ridge(s, foreRidge, H * 0.94, H * 0.035, "#151028");

        // Majestic soaring eagles gliding on mountain thermals
        drawSoaringFlock(s, eagles, t, "rgba(25, 18, 38, 0.92)");
      },
    };
  },
};

export default world;
