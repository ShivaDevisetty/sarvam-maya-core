import type { WorldModule } from "../types";
import { birds, clouds, glowAt, mkBirds, mkClouds, mkRidge, rays, ridge, skyFill } from "../paint2d";
import { ease, lerp } from "../threeKit";

// A snow peak with the sun rising behind it, a sea of clouds between ridges and slowly gliding birds.
const PEAK = [[0.12, 0.78], [0.3, 0.5], [0.38, 0.42], [0.44, 0.36], [0.5, 0.27], [0.56, 0.35], [0.6, 0.33], [0.68, 0.45], [0.88, 0.78]];

const world: WorldModule = {
  kind: "2d",
  create({ s }) {
    const ridges = [mkRidge(3), mkRidge(4), mkRidge(5)];
    const cl = mkClouds(10, 0.6, 0.7), cl2 = mkClouds(10, 0.72, 0.8);
    const bd = mkBirds(4).map((b) => ({ ...b, sp: b.sp * 0.6 }));

    return {
      draw(t) {
        const { g, W, H } = s;
        const p = ease(t / 10), sx = W * 0.5, sy = lerp(H * 0.5, H * 0.2, p);
        skyFill(s, [[0, "#1a2446"], [0.45, "#7d5c8c"], [0.72, "#ef9a74"], [0.9, "#ffd49a"]]);
        g.globalCompositeOperation = "lighter";
        glowAt(s, sx, sy, Math.max(W, H) * 0.5, "255,190,120", 0.4); glowAt(s, sx, sy, H * 0.07, "255,248,225", 1);
        g.globalCompositeOperation = "source-over";
        rays(s, sx, sy, 16, "255,220,170", 0.03, t);
        g.fillStyle = "#8b7aa6"; g.beginPath(); g.moveTo(0, H * 0.8); PEAK.forEach(([x, y]) => g.lineTo(x * W, y * H)); g.lineTo(W, H * 0.8); g.fill();
        // snow cap
        g.fillStyle = "rgba(255,230,225,.95)"; g.beginPath();
        g.moveTo(W * 0.43, H * 0.375); g.lineTo(W * 0.5, H * 0.27); g.lineTo(W * 0.56, H * 0.35); g.lineTo(W * 0.6, H * 0.33); g.lineTo(W * 0.62, H * 0.36);
        g.lineTo(W * 0.57, H * 0.375); g.lineTo(W * 0.53, H * 0.36); g.lineTo(W * 0.5, H * 0.385); g.lineTo(W * 0.47, H * 0.365); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,190,150,.25)"; g.beginPath(); g.moveTo(W * 0.5, H * 0.27); g.lineTo(W * 0.68, H * 0.45); g.lineTo(W * 0.88, H * 0.78); g.lineTo(W * 0.5, H * 0.78); g.fill();
        ridge(s, ridges[0], H * 0.64, H * 0.05, "#6e5f8e"); clouds(s, cl, t * 0.6, "255,225,220", 0.3);
        ridge(s, ridges[1], H * 0.76, H * 0.05, "#453a66"); clouds(s, cl2, t * 0.5, "250,210,210", 0.25);
        ridge(s, ridges[2], H * 0.88, H * 0.04, "#241d3d"); ridge(s, null, H * 0.97, 0, "#120e22");
        birds(s, bd, t, "rgba(30,20,40,.85)", 2.5);
      },
    };
  },
};

export default world;
