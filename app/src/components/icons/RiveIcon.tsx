"use client";

import { useEffect, useRef } from "react";

// Rive's runtime and WASM load only when a Rive icon is first shown, and the WASM is served from our own
// /public (the runtime would otherwise fetch it from a CDN, which breaks offline use on the Pi).
// ponytail: each icon loads the .riv by URL and relies on the browser cache; share one RiveFile if many icons appear at once.
const RIV = "/icons/rive/icon-set.riv";
const WASM = "/icons/rive/rive.wasm";

// "rgb(r, g, b)" -> Rive's ARGB number, so the icon takes the surrounding text colour.
function argb(css: string) {
  const [r, g, b] = (css.match(/\d+(\.\d+)?/g) ?? ["0", "0", "0"]).map(Number);
  return ((255 << 24) | (r << 16) | (g << 8) | b) >>> 0;
}

export default function RiveIcon({ artboard, stateMachine, size, onFail }: { artboard: string; stateMachine: string; size: number; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let instance: { cleanup: () => void } | null = null;

    import("@rive-app/canvas-lite")
      .then(({ Rive, RuntimeLoader }) => {
        if (cancelled || !canvas.current) return;
        RuntimeLoader.setWasmUrl(WASM);
        const element = canvas.current;
        const rive = new Rive({
          src: RIV, artboard, stateMachines: stateMachine, canvas: element, autoplay: true, autoBind: true,
          onLoad: () => {
            rive.resizeDrawingSurfaceToCanvas();
            const vm = rive.viewModelInstance;
            const color = vm?.color("color");
            if (color) color.value = argb(getComputedStyle(element).color);
            const active = vm?.boolean("active");
            if (active) active.value = false; // no looping; the file's own hover/click listeners animate it
          },
          onLoadError: () => { if (!cancelled) onFail(); },
        });
        instance = rive;
      })
      .catch(() => { if (!cancelled) onFail(); });

    return () => { cancelled = true; instance?.cleanup(); };
  }, [artboard, stateMachine, onFail]);

  return <canvas ref={canvas} width={size * 2} height={size * 2} style={{ width: size, height: size }} className="shrink-0" aria-hidden="true" />;
}
