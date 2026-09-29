import type * as THREE_NS from "three";

export const TAU = Math.PI * 2;
export const ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 3); };
export const easeIO = (x: number) => { x = Math.min(1, Math.max(0, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
export const mixc = (a: number[], b: number[], k: number) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// Evenly spread point i of n on a unit sphere
export function fib(i: number, n: number): [number, number, number] {
  const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), th = i * 2.399963;
  return [Math.cos(th) * r, y, Math.sin(th) * r];
}

export type Particles = { n: number; pos: Float32Array; col: Float32Array; g: THREE_NS.BufferGeometry; pts: THREE_NS.Points };

// Helpers shared by every 3D world. One soft-dot texture, owned here and disposed with the engine.
export function createThreeKit(THREE: typeof THREE_NS) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.2, "rgba(255,255,255,.8)");
  gr.addColorStop(0.5, "rgba(255,255,255,.15)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const dot = new THREE.CanvasTexture(c);

  // Additive-blended point sprites give the glow look.
  function points(n: number, size: number): Particles {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    return { n, pos, col, g: geo, pts: new THREE.Points(geo, mat) };
  }

  function glow(color: number, scale: number, opacity: number) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(scale, scale, 1);
    return s;
  }

  // The starfield behind every 3D world. Built once by the engine and kept in the scene.
  function starfield() {
    const d = points(3500, 0.5);
    for (let i = 0; i < d.n; i++) {
      const [x, y, z] = fib(Math.floor(Math.random() * d.n), d.n);
      const r = 150 + Math.random() * 200;
      d.pos.set([x * r, y * r, z * r], i * 3);
      const k = Math.random(), b = 0.4 + Math.random() * 0.6;
      d.col.set(k < 0.3 ? [b * 0.9, b * 0.8, b] : k < 0.6 ? [b, b * 0.85, b * 0.6] : [b, b, b], i * 3);
    }
    return d.pts;
  }

  return { dot, points, glow, starfield };
}

export type ThreeKit = ReturnType<typeof createThreeKit>;
