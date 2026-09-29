import type { WorldModule } from "../types";
import { easeIO, gauss, lerp } from "../threeKit";

// The sun moves forward and each planet leaves a helix trail behind it. Each planet is a dashboard module.
// Planet names are DOM labels in the engine's overlay (removed on dispose). Intro: a sweeping camera move.
const PLANETS: [string, number, number, number[]][] = [
  ["Fitness", 1.6, 1.6, [0.5, 1, 0.7]], ["Calendar", 2.4, 1.1, [0.45, 0.85, 1]], ["Money", 3.4, 0.78, [1, 0.8, 0.4]],
  ["Family", 4.3, 0.56, [1, 0.6, 0.8]], ["Travel", 5.4, 0.42, [0.6, 0.72, 1]], ["Habits", 6.4, 0.32, [0.82, 0.66, 1]],
];

const world: WorldModule = {
  kind: "3d",
  create({ THREE, kit, root, camera, overlay, size, quality }) {
    root.rotation.y = 0.38;
    const V = 1.15, M = Math.round(420 * Math.max(0.5, quality));
    const pl = PLANETS.map(([n, r, w, c], i) => ({ n, r, w, c, ph: i * 1.3 }));

    const tr = kit.points(pl.length * M + 500, 0.05);
    root.add(tr.pts);
    const hd = kit.points(pl.length, 0.55);
    root.add(hd.pts);
    pl.forEach((p, i) => hd.col.set(p.c, i * 3));

    const DUST = Math.round(3000 * quality);
    const du = kit.points(DUST, 0.07), dx = new Float32Array(DUST);
    for (let i = 0; i < DUST; i++) {
      dx[i] = Math.random() * 40 - 30;
      du.pos.set([0, gauss() * 9, gauss() * 9], i * 3);
      const b = 0.25 + Math.random() * 0.35;
      du.col.set([b, b * 0.9, b * 0.75], i * 3);
    }
    root.add(du.pts);
    root.add(kit.glow(0xffffff, 2.2, 0.95)); root.add(kit.glow(0xffc46b, 7, 0.6)); root.add(kit.glow(0xff9a40, 16, 0.18));

    const labels = pl.map((p) => {
      const el = document.createElement("div");
      el.style.cssText = "position:absolute;left:0;top:0;font-size:12px;color:#F4ECDD;text-shadow:0 0 6px #000;white-space:nowrap;display:none";
      el.textContent = p.n;
      const small = document.createElement("small");
      small.style.cssText = "display:block;color:#B3A58E;font-size:10px";
      small.textContent = "module";
      el.appendChild(small);
      overlay.appendChild(el);
      return el;
    });
    const v = new THREE.Vector3();

    return {
      update(t) {
        let o = 0;
        pl.forEach((p, pi) => {
          for (let k = 0; k < M; k++) {
            const L = k * 0.035, th = p.w * (t - L) + p.ph;
            tr.pos[o * 3] = -V * L + p.r * Math.cos(th) * 0.45; tr.pos[o * 3 + 1] = p.r * Math.sin(th); tr.pos[o * 3 + 2] = p.r * Math.cos(th) * 0.89;
            const b = Math.pow(1 - k / M, 1.4);
            tr.col[o * 3] = p.c[0] * b; tr.col[o * 3 + 1] = p.c[1] * b; tr.col[o * 3 + 2] = p.c[2] * b; o++;
          }
          const th = p.w * t + p.ph;
          hd.pos.set([p.r * Math.cos(th) * 0.45, p.r * Math.sin(th), p.r * Math.cos(th) * 0.89], pi * 3);
        });
        // the sun's own trail
        for (let k = 0; k < 500; k++) {
          tr.pos[o * 3] = -k * 0.045; tr.pos[o * 3 + 1] = 0; tr.pos[o * 3 + 2] = 0;
          const b = Math.pow(1 - k / 500, 2) * 0.9;
          tr.col[o * 3] = b; tr.col[o * 3 + 1] = b * 0.75; tr.col[o * 3 + 2] = b * 0.35; o++;
        }
        tr.g.attributes.position.needsUpdate = true; tr.g.attributes.color.needsUpdate = true; hd.g.attributes.position.needsUpdate = true;
        for (let i = 0; i < DUST; i++) { let x = dx[i] - t * V; x = (((x + 30) % 40) + 40) % 40 - 30; du.pos[i * 3] = x; }
        du.g.attributes.position.needsUpdate = true;

        const { w, h } = size();
        root.updateMatrixWorld();
        pl.forEach((_, i) => {
          v.fromArray(hd.pos, i * 3).applyMatrix4(root.matrixWorld).project(camera);
          const el = labels[i];
          if (v.z > 1) { el.style.display = "none"; return; }
          el.style.display = "block";
          el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w + 10}px,${(-v.y * 0.5 + 0.5) * h - 8}px)`;
        });
      },
      cameraAt: (p, t) => [lerp(1, 6, p) + Math.sin(t * 0.05), lerp(1, 3.4, p), lerp(32, 11.5, easeIO(p)), -3, 0, 0],
    };
  },
};

export default world;
