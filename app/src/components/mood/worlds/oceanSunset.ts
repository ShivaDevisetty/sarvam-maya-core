import type { WorldModule } from "../types";
import {
  R,
  drawLifelikeClouds,
  drawSoaringFlock,
  fish,
  glowAt,
  mkLifelikeClouds,
  mkOceanSwell,
  mkSoaringFlock,
  oceanWaterLayer,
  realisticGlitterPath,
  skyFill,
  vgrad,
} from "../paint2d";
import { TAU, ease } from "../threeKit";

// A lifelike ocean sunset: physical multi-harmonic Gerstner wave swells,
// a glittering specular sunlight track dancing across wave slopes, volumetric clouds
// with golden illuminated rims, and an underwater realm with sun caustics,
// schooling tropical fish, and buoyant micro-bubbles.
const FISH_COLOURS = ["#ff7b2b", "#ffd166", "#38bdf8", "#f472b6", "#fb923c"];

const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const swell = mkOceanSwell(6);
    const clouds = mkLifelikeClouds(Math.round(7 * quality), 0.08, 0.32);
    const gulls = mkSoaringFlock(5);

    const fishes = Array.from(
      { length: Math.round(52 * Math.max(0.5, quality)) },
      (_, i) => ({
        x: Math.random(),
        y: R(0.68, 0.96),
        v: R(0.025, 0.055) * (i % 6 ? 1 : -1),
        s: R(0.65, 1.35),
        c: FISH_COLOURS[i % FISH_COLOURS.length],
        p: R(0, TAU),
      })
    );

    const bubbles = Array.from(
      { length: Math.round(65 * Math.max(0.5, quality)) },
      () => ({
        x: Math.random(),
        y: Math.random(),
        v: R(0.025, 0.07),
        r: R(1.2, 3.4),
        wobble: R(1.5, 4.0),
      })
    );

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const hz = H * 0.44;
        const wl = H * 0.63;
        const sx = W * 0.5;
        const sy = hz - H * 0.08 + ease(t / 25) * H * 0.07;

        skyFill(
          s,
          [
            [0, "#1d163d"],
            [0.35, "#5d2d58"],
            [0.65, "#b5485d"],
            [0.85, "#f07c4d"],
            [1, "#ffc272"],
          ],
          hz
        );

        g.save();
        g.globalCompositeOperation = "lighter";
        glowAt(s, sx, sy, Math.max(W, H) * 0.45, "255, 140, 75", 0.42);
        glowAt(s, sx, sy, H * 0.14, "255, 205, 130", 0.85);
        glowAt(s, sx, sy, H * 0.06, "255, 245, 220", 1.0);
        g.restore();

        g.save();
        g.beginPath();
        g.rect(0, 0, W, hz);
        g.clip();
        g.fillStyle = "#fff1d0";
        g.beginPath();
        g.arc(sx, sy, H * 0.055, 0, TAU);
        g.fill();
        g.restore();

        drawLifelikeClouds(s, clouds, t * 0.5, "245, 150, 140", "255, 230, 190", 0.32, sx, sy);
        drawSoaringFlock(s, gulls, t, "rgba(35, 18, 38, 0.88)");

        oceanWaterLayer(
          s,
          swell,
          hz,
          wl,
          t,
          [
            [0, "#6c3254"],
            [0.45, "#3b2344"],
            [1, "#172740"],
          ],
          "rgba(255, 210, 170, 0.35)"
        );

        realisticGlitterPath(
          s,
          swell,
          sx,
          sy,
          hz,
          wl,
          "255, 195, 120",
          0.65,
          t
        );

        g.fillStyle = vgrad(
          s,
          [
            [0, "#195d78"],
            [0.35, "#0d3b54"],
            [1, "#031524"],
          ],
          wl,
          H
        );
        g.beginPath();
        g.moveTo(0, H);
        for (let x = 0; x <= W + 6; x += 6) {
          const wave =
            Math.sin(x * 0.015 + t * 1.6) * 5 +
            Math.sin(x * 0.035 - t * 2.2) * 2.5 +
            Math.cos(x * 0.07 + t * 3.1) * 1.2;
          g.lineTo(x, wl + wave);
        }
        g.lineTo(W, H);
        g.closePath();
        g.fill();

        g.save();
        g.globalCompositeOperation = "lighter";
        for (let i = 0; i < 9; i++) {
          const shaftPhase = t * 0.4 + i * 0.85;
          const x0 = W * (0.04 + i * 0.12) + Math.sin(shaftPhase) * 25;
          const wTop = 45 + Math.sin(shaftPhase * 1.5) * 18;
          const xBot = x0 + 120 + Math.sin(shaftPhase * 0.8) * 45;
          const wBot = 160 + Math.cos(shaftPhase) * 35;

          const shaftGrad = g.createLinearGradient(0, wl, 0, H);
          shaftGrad.addColorStop(0, "rgba(255, 220, 160, 0.075)");
          shaftGrad.addColorStop(0.5, "rgba(100, 220, 240, 0.045)");
          shaftGrad.addColorStop(1, "rgba(30, 140, 180, 0)");

          g.fillStyle = shaftGrad;
          g.beginPath();
          g.moveTo(x0, wl);
          g.lineTo(x0 + wTop, wl);
          g.lineTo(xBot + wBot, H);
          g.lineTo(xBot, H);
          g.closePath();
          g.fill();
        }
        g.restore();

        const fs = Math.min(W, H) / 82;
        for (const f of fishes) {
          f.x += f.v * dt;
          if (f.x > 1.1) f.x = -0.1;
          if (f.x < -0.1) f.x = 1.1;
          const swimWobble = Math.sin(t * 1.5 + f.p) * 6;
          fish(
            s,
            f.x * W,
            f.y * H + swimWobble,
            f.s * fs,
            f.v > 0 ? 1 : -1,
            f.c,
            t * 1.4 + f.p
          );
        }

        g.save();
        g.strokeStyle = "rgba(180, 235, 255, 0.65)";
        g.fillStyle = "rgba(220, 248, 255, 0.25)";
        for (const b of bubbles) {
          b.y -= b.v * dt;
          if (b.y < 0) b.y = 1;
          const bx = b.x * W + Math.sin(t * b.wobble + b.x * 12) * 5;
          const by = wl + b.y * (H - wl);

          g.beginPath();
          g.arc(bx, by, b.r, 0, TAU);
          g.fill();
          g.stroke();

          g.fillStyle = "rgba(255, 255, 255, 0.85)";
          g.beginPath();
          g.arc(bx - b.r * 0.35, by - b.r * 0.35, b.r * 0.3, 0, TAU);
          g.fill();
          g.fillStyle = "rgba(220, 248, 255, 0.25)";
        }
        g.restore();
      },
    };
  },
};

export default world;
