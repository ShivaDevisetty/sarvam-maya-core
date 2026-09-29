import type { WorldModule } from "../types";
import { birds, clouds, forestOn, glowAt, mkBirds, mkClouds, mkForest, mkRidge, rays, ridge, skyFill, vgrad } from "../paint2d";
import { ease, lerp } from "../threeKit";

// Forest, sunrise, birds, pink clouds and mist between hill layers. The sun rises during the intro.
const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const f1 = mkRidge(4), f2 = mkRidge(5);
    const t1 = mkForest(Math.round(70 * quality) + 20, 0.7, 1.1), t2 = mkForest(Math.round(80 * quality) + 20, 0.8, 1.2);
    const t3 = mkForest(40, 1, 1.6, (x) => x < 0.3 || x > 0.7);
    const cl = mkClouds(7, 0.08, 0.32), bd = mkBirds(9);

    return {
      draw(t) {
        const { g, W, H } = s;
        const p = ease(t / 10), sx = W * 0.62, sy = lerp(H * 0.8, H * 0.34, p);
        skyFill(s, [[0, "#1f2b55"], [0.45, "#7d6aa3"], [0.72, "#f2a98f"], [0.9, "#ffd8a3"]]);
        g.globalAlpha = p * 0.55; skyFill(s, [[0, "#5f8fd0"], [0.5, "#b9d2ec"], [0.8, "#ffe3b8"], [1, "#fff0cf"]]); g.globalAlpha = 1;
        g.globalCompositeOperation = "lighter";
        glowAt(s, sx, sy, Math.max(W, H) * 0.45, "255,200,130", 0.35); glowAt(s, sx, sy, H * 0.08, "255,245,220", 0.95);
        g.globalCompositeOperation = "source-over";
        rays(s, sx, sy, 14, "255,220,160", 0.03, t);
        clouds(s, cl, t, "255,228,215", 0.22);
        birds(s, bd, t, "rgba(50,40,70,.75)");
        ridge(s, f1, H * 0.62, H * 0.06, "rgba(125,108,155,.9)");
        g.fillStyle = vgrad(s, [[0, "rgba(255,232,222,0)"], [0.5, "rgba(255,232,222,.4)"], [1, "rgba(255,232,222,0)"]], H * 0.6, H * 0.74); g.fillRect(0, H * 0.6, W, H * 0.14);
        ridge(s, f2, H * 0.72, H * 0.04, "#5a4e78"); forestOn(s, t1, f2, H * 0.72, H * 0.04, H * 0.07, "#5a4e78");
        g.fillStyle = vgrad(s, [[0, "rgba(255,225,215,0)"], [0.5, "rgba(255,225,215,.3)"], [1, "rgba(255,225,215,0)"]], H * 0.72, H * 0.84); g.fillRect(0, H * 0.72, W, H * 0.12);
        ridge(s, null, H * 0.84, 0, "#2e2848"); forestOn(s, t2, null, H * 0.84, 0, H * 0.1, "#2e2848");
        ridge(s, null, H * 0.95, 0, "#16132a"); forestOn(s, t3, null, H * 0.96, 0, H * 0.24, "#16132a");
      },
    };
  },
};

export default world;
