"use client";

import { AppIcon } from "@/components/icons/AppIcon";
import { setAmountsHidden, useDisplay } from "@/components/DisplayProvider";

// The eye in Spending's and Net Worth's headers: hides every amount of money on this device, or shows them again.
export function HideAmountsButton() {
  const hidden = !!useDisplay().hideAmounts;
  const label = hidden ? "Show amounts" : "Hide amounts";
  return (
    <button
      type="button"
      onClick={() => setAmountsHidden(!hidden)}
      aria-label={label}
      aria-pressed={hidden}
      title={label}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface-muted text-fg transition-transform active:scale-95 motion-reduce:transition-none"
    >
      <AppIcon name={hidden ? "eye-off" : "eye"} size={18} />
    </button>
  );
}
