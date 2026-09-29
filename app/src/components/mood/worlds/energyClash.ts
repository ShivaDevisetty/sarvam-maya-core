import type { WorldModule } from "../types";
import { R, glowAt } from "../paint2d";
import { TAU, fib, lerp } from "../threeKit";

// An original design: an amber energy core with rotating dashed rings meets a cyan particle sphere. Crackling
// light streams collide at a white-hot point that pushes back and forth, with random surges. Portrait: stacked.
const AM = "255,170,60", CY = "90,220,255";

const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const sp = Array.from({ length: Math.round(1400 * quality) }, (_, i) => ({ s: i % 2 ? 1 : -1, u: Math.random(), v: R(0.25, 0.6), o: R(-1, 1), w: R(0, TAU) }));
    const sph = Array.from({ length: 260 }, (_, i) => fib(i, 260));
    let burst: { x: number; y: number; vx: number; vy: number; l: number; c: string }[] = [];
    let surge = 0, next = 3, sd = 1;

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        const hor = W >= H, S = Math.min(W, H);
        g.fillStyle = "#03060f"; g.fillRect(0, 0, W, H);
        // faint perspective grid floor
        g.strokeStyle = "rgba(120,180,255,.07)"; g.lineWidth = 1;
        const hz = H * 0.62;
        for (let i = -20; i <= 20; i++) { g.beginPath(); g.moveTo(W / 2 + i * 20, hz); g.lineTo(W / 2 + i * W * 0.15, H); g.stroke(); }
        for (let j = 1; j < 10; j++) { const y = hz + Math.pow(j / 10, 2) * (H - hz); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

        if (t > next) { surge = 1; next = t + R(5, 8); sd = Math.random() < 0.5 ? -1 : 1; }
        surge *= Math.pow(0.25, dt);
        const push = Math.sin(t * 0.35) * 0.1 + Math.sin(t * 1.25) * 0.025 + surge * 0.12 * sd;
        const A = hor ? { x: W * 0.18, y: H * 0.5 } : { x: W * 0.5, y: H * 0.26 };
        const B = hor ? { x: W * 0.82, y: H * 0.5 } : { x: W * 0.5, y: H * 0.72 };
        const k = 0.5 + push, C = { x: lerp(A.x, B.x, k), y: lerp(A.y, B.y, k) };
        const ax = B.x - A.x, ay = B.y - A.y, L = Math.hypot(ax, ay), nx = -ay / L, ny = ax / L;

        g.globalCompositeOperation = "lighter";
        glowAt(s, A.x, A.y, S * 0.3, AM, 0.25); glowAt(s, B.x, B.y, S * 0.3, CY, 0.22);
        ([[A, AM], [B, CY]] as const).forEach(([P, col]) => {
          for (let st = 0; st < 22; st++) {
            const amp = S * R(0.04, 0.14);
            g.strokeStyle = `rgba(${col},${R(0.15, 0.45)})`; g.lineWidth = R(0.6, 1.8); g.beginPath(); g.moveTo(P.x, P.y);
            for (let q = 1; q <= 10; q++) {
              const u = q / 10, env = Math.sin(Math.PI * u), off = (Math.random() - 0.5) * amp * env + Math.sin(t * 2 + st) * amp * 0.5 * env;
              g.lineTo(lerp(P.x, C.x, u) + nx * off, lerp(P.y, C.y, u) + ny * off);
            }
            g.stroke();
          }
        });
        for (const p of sp) {
          p.u += p.v * dt;
          if (p.u > 1) { p.u = 0; p.o = R(-1, 1); }
          const P = p.s > 0 ? A : B, env = Math.sin(Math.PI * p.u), off = p.o * S * 0.12 * env + Math.sin(t * 3 + p.w) * 6 * env;
          g.fillStyle = `rgba(${p.s > 0 ? AM : CY},${0.4 + 0.6 * p.u})`;
          g.fillRect(lerp(P.x, C.x, p.u) + nx * off, lerp(P.y, C.y, p.u) + ny * off, 1.7, 1.7);
        }
        // amber core with rotating dashed rings
        glowAt(s, A.x, A.y, S * 0.07, "255,240,200", 0.9);
        g.strokeStyle = `rgba(${AM},.75)`;
        ([[0.09, [3, 5], 0.8], [0.12, [20, 10], -0.5], [0.15, [1, 4], 0.3], [0.18, [40, 12, 6, 12], -0.2]] as [number, number[], number][]).forEach(([r, dash, spd], i) => {
          g.setLineDash(dash); g.lineWidth = i === 1 ? 3 : 1.4;
          g.beginPath(); g.arc(A.x, A.y, S * r, t * spd, t * spd + Math.PI * 1.6); g.stroke();
        });
        g.setLineDash([]);
        // cyan particle sphere
        const ry = t * 0.5, rad = S * 0.13;
        g.fillStyle = `rgba(${CY},.85)`;
        for (const [x, y, z] of sph) {
          const X = x * Math.cos(ry) - z * Math.sin(ry), Z = x * Math.sin(ry) + z * Math.cos(ry), j = 1 + 0.08 * Math.sin(y * 6 + t * 5) * (0.5 + surge);
          g.globalAlpha = 0.3 + (0.7 * (Z + 1)) / 2; g.fillRect(B.x + X * rad * j, B.y + y * rad * j, 1.8, 1.8);
        }
        g.globalAlpha = 1;
        glowAt(s, B.x, B.y, S * 0.05, "220,250,255", 0.8);
        // clash point
        const I = 0.6 + 0.4 * Math.abs(Math.sin(t * 1.7)) + surge;
        glowAt(s, C.x, C.y, S * 0.2 * I, "255,255,255", 0.3); glowAt(s, C.x, C.y, S * 0.05 * I, "255,255,255", 0.95);
        if (Math.random() < 0.5 + surge) for (let i = 0; i < 6; i++) burst.push({ x: C.x, y: C.y, vx: R(-1, 1) * S * 0.4, vy: R(-1, 1) * S * 0.4, l: 1, c: Math.random() < 0.5 ? AM : CY });
        burst = burst.filter((b) => { b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt * 1.4; if (b.l <= 0) return false; g.fillStyle = `rgba(${b.c},${b.l})`; g.fillRect(b.x, b.y, 2, 2); return true; });
        if (surge > 0.6) { g.fillStyle = `rgba(255,255,255,${(surge - 0.6) * 0.25})`; g.fillRect(0, 0, W, H); }
        g.globalCompositeOperation = "source-over";
      },
    };
  },
};

export default world;
