"use client";

import { motion } from "framer-motion";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney, type Currency } from "@/lib/expensesClient";

export interface BudgetCardProps {
  category: string;
  iconName?: string;
  spent: number;
  limit: number;
  currency: Currency;
  color?: string;
  onClick?: () => void;
}

export function BudgetCard({
  category,
  iconName = "wallet",
  spent,
  limit,
  currency,
  color,
  onClick,
}: BudgetCardProps) {
  const percent = limit > 0 ? Math.min(Math.round((spent / limit) * 100), 100) : 0;
  const isOver = spent > limit;
  const isClose = !isOver && percent >= 85;
  const accent = color || "var(--accent)";

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 350, damping: 25 }}
      onClick={onClick}
      className={`rounded-card bg-surface p-5 shadow-[var(--shadow)] transition-colors ${
        onClick ? "cursor-pointer hover:bg-surface-muted/30" : ""
      }`}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ backgroundColor: accent }}
          >
            <AppIcon name={iconName as any} size={20} />
          </div>
          <div>
            <h4 className="text-base font-semibold tracking-tight text-fg">{category}</h4>
            <p className="text-xs text-muted">
              {percent}% of limit
              {isOver ? " · Over budget" : isClose ? " · Near limit" : ""}
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="block text-base font-bold tracking-tight text-fg">
            {formatMoney(spent, currency)}
          </span>
          <span className="block text-xs text-muted">
            / {formatMoney(limit, currency)}
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="h-full rounded-full"
          style={{
            backgroundColor: isOver ? "#d3403a" : isClose ? "#b87709" : accent,
          }}
        />
      </div>
    </motion.div>
  );
}

