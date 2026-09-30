import type { WorldModule } from "../types";
import {
  drawSpectralStars,
  forestOn,
  glowAt,
  mkFireflySwarm,
  mkForest,
  mkRidge,
  mkSpectralStars,
  realisticGlitterPath,
  ridge,
  skyFill,
  updateAndDrawFireflies,
  vgrad,
} from "../paint2d";

// Lifelike Magical Evening: twilight blue-hour sky, crescent moon with luminous lunar halo,
// a still lake mirroring the evening twilight and moonlit shore, and a swarm of fireflies
// exhibiting true luciferase enzymatic flash kinetics and erratic Brownian flight.
const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const stars = mkSpectralStars(Math.round(180 * quality), 0.52);
    const f = mkRidge(4);
    const back = mkForest(Math.round(95 * quality), 0.7, 1.15);
    const front = mkForest(Math.round(36 * quality), 1.0, 1.7, (x) => x < 0.25 || x > 0.75);
    const swarm = mkFireflySwarm(Math.round(150 * Math.max(0.5, quality)), 0.48, 0.94);

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const hz = H * 0.63;
        const lakeEnd = H * 0.88;

        skyFill(
          s,
          [
            [0, "#0c0a26"],
            [0.45, "#331c4f"],
            [0.75, "#933d59"],
            [0.92, "#db6d4f"],
            [1, "#f59666"],
          ],
          hz
        );

        drawSpectralStars(s, stars, t, Math.min(1, t / 5) * 0.85);

        const mx = W * 0.25;
        const my = H * 0.17;
        const r = H * 0.048;

        g.save();
        g.globalCompositeOperation = "lighter";
        glowAt(s, mx, my, r * 6, "255, 235, 195", 0.22);
        glowAt(s, mx, my, r * 1.8, "255, 245, 220", 0.6);
        g.restore();

        g.fillStyle = "#fff4dc";
        g.beginPath();
        g.arc(mx, my, r, Math.PI / 2, Math.PI * 1.5, false);
        g.ellipse(mx, my, r * 0.48, r, 0, Math.PI * 1.5, Math.PI / 2, true);
        g.fill();

        ridge(s, f, hz, H * 0.03, "#19102c");
        forestOn(s, back, f, hz, H * 0.03, H * 0.08, "#19102c");

        g.fillStyle = vgrad(
          s,
          [
            [0, "#5a2d52"],
            [0.35, "#24183e"],
            [0.75, "#100a22"],
            [1, "#070412"],
          ],
          hz,
          lakeEnd
        );
        g.fillRect(0, hz, W, lakeEnd - hz);

        realisticGlitterPath(
          s,
          [{ wavelength: 180, speed: 12, amp: 2.2, phase: 0 }],
          mx,
          my,
          hz,
          lakeEnd,
          "255, 235, 195",
          0.38,
          t
        );

        g.save();
        g.strokeStyle = "rgba(255, 195, 180, 0.14)";
        g.lineWidth = 1;
        for (let i = 0; i < 9; i++) {
          const y = hz + 6 + (i * (lakeEnd - hz - 10)) / 9;
          const rippleX = W * 0.35 + Math.sin(t * 0.8 + i) * 35;
          const rippleW = W * 0.3 + Math.cos(t * 0.6 + i * 2) * 20;
          g.beginPath();
          g.moveTo(rippleX, y);
          g.lineTo(rippleX + rippleW, y);
          g.stroke();
        }
        g.restore();

        ridge(s, null, H * 0.88, 0, "#080410");
        forestOn(s, front, null, H * 0.89, 0, H * 0.27, "#080410");

        updateAndDrawFireflies(s, swarm, t, dt);
      },
    };
  },
};

export default world;
