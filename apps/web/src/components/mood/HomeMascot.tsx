"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useDisplay } from "@/components/DisplayProvider";

// Trial (Settings › Home page): Drift, a Wobnimo 3D mascot (MIT, pinned to 0.2.0). Its code loads only on the Home page.
// It holds a still pose under the system's reduced-motion setting and stops drawing while off screen; with Settings ›
// Animations off, or no WebGL2, nothing shows.
const Mascot = dynamic(() => import("wobnimo/react").then((m) => m.Mascot), { ssr: false });

function hasWebGL2() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // only asking: hand the context straight back
    return !!gl;
  } catch {
    return false;
  }
}

export function HomeMascot() {
  const { animations } = useDisplay();
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(hasWebGL2()), []);

  if (!supported || animations === "off") return null;
  return (
    <div aria-hidden="true" className="pointer-events-auto mr-auto h-24 w-24 max-sm:h-[72px] max-sm:w-[72px]">
      <Mascot character="drift" floor={0.6} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
