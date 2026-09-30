import type { WorldModule } from "../types";
import {
  R,
  deer,
  glowAt,
  mkForest,
  mkRealisticRain,
  mkRidge,
  pine,
  ridge,
  skyFill,
  updateAndDrawRain,
  type CapillaryRipple,
  type SplashParticle,
} from "../paint2d";

// Lifelike Rainy Forest: depth-layered rain streaks with wind gust turbulence,
// ballistic rebound splash droplets and expanding capillary rings, wind-swayed pines,
// rolling volumetric ground mist, realistic multi-flash stepped-leader lightning,
// and a wild deer grazing in the downpour.
const COLS = ["#2f3f44", "#223136", "#152226", "#091418"];
const BASES = [0.55, 0.65, 0.76, 0.88];
const SCALE = [0.075, 0.11, 0.15, 0.22];

const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const rainDrops = mkRealisticRain(Math.round(750 * quality));
    const splashes: SplashParticle[] = [];
    const ripples: CapillaryRipple[] = [];

    const layers = [0, 1, 2, 3].map((i) => ({
      f: mkRidge(4),
      t: mkForest(Math.round((60 + i * 14) * quality), 0.75, 1.25),
    }));

    let nextFlash = R(5, 10);
    let flashStage = 0;
    let flashTimer = 0;
    let flashBrightness = 0;

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const groundY = H * 0.94;

        if (t > nextFlash && flashStage === 0) {
          flashStage = 1;
          flashTimer = 0.04;
          flashBrightness = 0.45;
          nextFlash = t + R(8, 15);
        } else if (flashStage > 0) {
          flashTimer -= dt;
          if (flashTimer <= 0) {
            flashStage++;
            if (flashStage === 2) {
              flashTimer = 0.03;
              flashBrightness = 0.15;
            } else if (flashStage === 3) {
              flashTimer = 0.09;
              flashBrightness = 1.0;
            } else if (flashStage === 4) {
              flashTimer = 0.22;
              flashBrightness = 0.4;
            } else {
              flashStage = 0;
              flashBrightness = 0;
            }
          }
        }

        skyFill(s, [
          [0, "#10181d"],
          [0.45, "#1e292e"],
          [0.85, "#303d42"],
          [1, "#414f54"],
        ]);

        if (flashBrightness > 0.05) {
          g.save();
          g.globalCompositeOperation = "lighter";
          g.fillStyle = `rgba(215, 235, 255, ${flashBrightness * 0.55})`;
          g.fillRect(0, 0, W, H * 0.8);
          glowAt(s, W * 0.4, H * 0.15, W * 0.5, "225, 240, 255", flashBrightness * 0.4);
          g.restore();
        }

        const windSway = Math.sin(t * 1.8) * 4 + Math.cos(t * 0.8) * 2;

        layers.forEach((l, i) => {
          const baseY = H * BASES[i];
          const amp = H * 0.035;
          const treeH = H * SCALE[i];

          ridge(s, l.f, baseY, amp, COLS[i]);

          for (const tr of l.t) {
            const px = tr.x * W;
            const py = baseY - (l.f ? l.f(tr.x * 3) * amp : 0) + 3;
            pine(s, px + (windSway * (i + 1) * 0.15), py, tr.h * treeH, COLS[i]);
          }

          if (i < 3) {
            const mistCount = 7;
            for (let k = 0; k < mistCount; k++) {
              const mx = (((k / mistCount + t * 0.007 * (i + 1)) % 1.25) - 0.12) * W;
              const my = baseY + 4 + Math.sin(t * 0.5 + k) * 6;
              glowAt(s, mx, my, W * 0.19, "175, 195, 200", 0.22);
            }
          }
        });

        const headCycle = (Math.sin(t * 0.38) - 0.15) * 1.8;
        const headAngle = Math.max(0, Math.min(1, headCycle));
        const deerScale = Math.min(W, H) / 510;
        deer(s, W * 0.72, H * 0.895, deerScale, headAngle, "#060e11");

        g.fillStyle = "#050b0d";
        g.fillRect(0, groundY, W, H - groundY);

        g.save();
        g.fillStyle = "rgba(180, 210, 220, 0.08)";
        g.fillRect(0, groundY, W, 4);
        g.restore();

        updateAndDrawRain(s, rainDrops, splashes, ripples, dt, t, groundY);
      },
    };
  },
};

export default world;
