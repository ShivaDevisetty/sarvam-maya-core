import type { ReactNode } from "react";

export function FilterPills<T extends string>({
  options,
  value,
  onChange,
  activeTone = "accent",
  wrap = false,
}: {
  options: { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  activeTone?: "accent" | "peach";
  // Many pills: wrap onto more rows from tablet width up; phones swipe sideways with no visible scrollbar track.
  wrap?: boolean;
}) {
  // Cashew's selection chips: the chosen one in the secondaryContainer colour, the rest on the light track colour.
  // The padding keeps focus rings from being clipped by the scroll box.
  const activeClass =
    activeTone === "peach"
      ? "bg-tint-peach text-fg font-semibold"
      : "bg-container text-on-container font-medium";
  const inactiveClass =
    activeTone === "peach"
      ? "bg-surface-muted/60 text-fg hover:bg-tint-peach/40"
      : "bg-surface-muted text-fg hover:bg-container/60";

  return (
    <div className={`-m-1 flex gap-2 p-1 ${wrap ? "overflow-x-auto [scrollbar-width:none] sm:flex-wrap sm:overflow-visible" : "overflow-x-auto [scrollbar-width:thin]"}`}>
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors ${
            value === option.value ? activeClass : inactiveClass
          }`}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
