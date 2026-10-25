import type { ReactNode } from "react";
import clsx from "clsx";

// Cashew's tab selector (IncomeExpenseTabSelector): a light track with the chosen option in the secondaryContainer
// colour. value may match none of the options (nothing shown as chosen).
export function Segmented<T extends string>({ options, value, onChange, label, wrap = false }: {
  options: { value: T; label: ReactNode; className?: string }[];
  value: T | null;
  onChange: (value: T) => void;
  label: string;
  wrap?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={clsx("flex gap-1 rounded-[15px] bg-surface-muted p-1", wrap && "flex-wrap")}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button key={option.value} type="button" aria-pressed={on} onClick={() => onChange(option.value)}
            className={clsx("flex items-center justify-center gap-1.5 rounded-[12px] px-3 py-1.5 text-sm font-medium transition-colors", on ? "bg-container text-on-container" : "text-muted hover:text-fg", option.className)}>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
