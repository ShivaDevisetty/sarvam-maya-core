"use client";

import { createContext, useContext, useState } from "react";
import { DEFAULT_LOOK, type CategoryLook } from "@/lib/categoryLook";

type Value = CategoryLook & { setLook: (look: CategoryLook) => void };
const Context = createContext<Value>({ ...DEFAULT_LOOK, setLook: () => undefined });

// This account's category picture look, read on the server by the dashboard layout so the first render already uses
// it. The shape is drawn by CSS from data-cat-shape on the app frame (theme/sarvix.css); setLook changes both live.
export function CategoryLookProvider({ initial, children }: { initial: CategoryLook; children: React.ReactNode }) {
  const [look, setState] = useState(initial);
  const setLook = (next: CategoryLook) => {
    setState(next);
    const frame = document.querySelector<HTMLElement>("[data-app-frame]");
    if (frame) { if (next.shape) frame.dataset.catShape = next.shape; else delete frame.dataset.catShape; }
  };
  return <Context.Provider value={{ ...look, setLook }}>{children}</Context.Provider>;
}

export const useCategoryLook = () => useContext(Context);
