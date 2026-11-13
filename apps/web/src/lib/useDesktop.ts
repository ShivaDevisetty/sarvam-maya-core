"use client";

import { useEffect, useState } from "react";

// Whether the screen is laptop width (Tailwind's md, 768px), known after mount; false in the server's HTML. For things
// that should exist only once on screen (the bell lives in the top bar on laptops and in the page header on phones).
export function useDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return desktop;
}
