"use client";

import { useMemo } from "react";
import {
  SpendingLineChart,
  CategoryPieChart,
  BudgetHistoryBarChart,
  SpendingHeatMap,
} from "@/components/ui/charts";
import { formatMoney } from "@/lib/bankingSections";

type Props = {
  transactions: any[];
  categories: any[];
  currency: string;
};

export function AllSpendingTab({ transactions, categories, currency }: Props) {
  const activeCurrency = currency === "ALL" ? "USD" : currency;
  const now = new Date();
  const currentMonthStr = now.toISOString().slice(0, 7);

  // Category map
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // 1. Line Chart: Cumulative daily spend for current month
  const linePoints = useMemo(() => {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dailyMap: Record<number, number> = {};
    for (let i = 1; i <= daysInMonth; i++) dailyMap[i] = 0;

    for (const t of transactions) {
      if (t.type !== "EXPENSE") continue;
      const d = new Date(t.date);
      if (d.toISOString().slice(0, 7) === currentMonthStr) {
        dailyMap[d.getDate()] = (dailyMap[d.getDate()] || 0) + (Number(t.amount) || 0);
      }
    }

    let running = 0;
    const points = [];
    const maxDay = now.getDate();
    for (let day = 1; day <= maxDay; day++) {
      running += dailyMap[day] || 0;
      points.push({
        label: `${day}`,
        amount: running,
      });
    }
    return points;
  }, [transactions, now, currentMonthStr]);

  // 2. Pie Chart: Slices by category
  const pieSlices = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const t of transactions) {
      if (t.type !== "EXPENSE") continue;
      const d = new Date(t.date);
      if (d.toISOString().slice(0, 7) === currentMonthStr) {
        const cid = t.categoryId || "uncategorized";
        totals[cid] = (totals[cid] || 0) + (Number(t.amount) || 0);
      }
    }

    return Object.entries(totals)
      .map(([cid, amount]) => {
        const cat = catMap.get(cid);
        return {
          id: cid,
          name: cat?.name || "Uncategorized",
          amount,
          color: cat?.color || "#5b6b7f",
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, catMap, currentMonthStr]);

  // 3. Heatmap Days
  const heatMapDays = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of transactions) {
      if (t.type !== "EXPENSE") continue;
      const dateKey = String(t.date).slice(0, 10);
      map[dateKey] = (map[dateKey] || 0) + (Number(t.amount) || 0);
    }
    return Object.entries(map).map(([date, amount]) => ({ date, amount }));
  }, [transactions]);

  // 4. Bar Chart: Past 6 months
  const barData = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toISOString().slice(0, 7);
      const label = d.toLocaleString("default", { month: "short" });
      months.push({ key, label });
    }

    return months.map(({ key, label }) => {
      let spent = 0;
      let income = 0;
      for (const t of transactions) {
        if (String(t.date).slice(0, 7) === key) {
          const amt = Number(t.amount) || 0;
          if (t.type === "EXPENSE") spent += amt;
          else if (t.type === "INCOME") income += amt;
        }
      }
      return {
        period: label,
        spent,
        income,
      };
    });
  }, [transactions, now]);

  // 5. Top Merchants Table
  const topMerchants = useMemo(() => {
    const totals: Record<string, { count: number; total: number }> = {};
    for (const t of transactions) {
      if (t.type !== "EXPENSE") continue;
      const name = t.merchant || t.description || "Unknown";
      if (!totals[name]) totals[name] = { count: 0, total: 0 };
      totals[name].count += 1;
      totals[name].total += Number(t.amount) || 0;
    }
    return Object.entries(totals)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [transactions]);

  return (
    <div className="flex flex-col gap-6">
      {/* 2-column Chart Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cumulative Monthly Spending */}
        <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
          <div className="mb-4">
            <h3 className="text-lg font-bold text-fg">Daily Spending Progression</h3>
            <p className="text-xs text-muted">Cumulative spend for {now.toLocaleString("default", { month: "long" })}</p>
          </div>
          <SpendingLineChart points={linePoints} height={200} />
        </div>

        {/* Category Breakdown */}
        <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
          <div className="mb-4">
            <h3 className="text-lg font-bold text-fg">Category Breakdown</h3>
            <p className="text-xs text-muted">Spending distribution across categories</p>
          </div>
          <CategoryPieChart
            slices={pieSlices}
            currencyCode={activeCurrency}
            size={180}
            showLegend={true}
          />
        </div>
      </div>

      {/* Heatmap Section */}
      <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
        <div className="mb-4">
          <h3 className="text-lg font-bold text-fg">Spending Activity Heatmap</h3>
          <p className="text-xs text-muted">Daily expenditure intensity over recent weeks</p>
        </div>
        <SpendingHeatMap days={heatMapDays} currencyCode={activeCurrency} weeksToShow={16} />
      </div>

      {/* History Bars & Top Merchants */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Past 6 Months Bars */}
        <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
          <div className="mb-4">
            <h3 className="text-lg font-bold text-fg">Past 6 Months Income vs Spend</h3>
            <p className="text-xs text-muted">Historical monthly comparison</p>
          </div>
          <BudgetHistoryBarChart data={barData} currencyCode={activeCurrency} height={220} />
        </div>

        {/* Top Merchants Table */}
        <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
          <div className="mb-4">
            <h3 className="text-lg font-bold text-fg">Top Merchants</h3>
            <p className="text-xs text-muted">Places you spend the most</p>
          </div>

          {topMerchants.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted">No merchant data available.</div>
          ) : (
            <div className="divide-y divide-surface-muted">
              {topMerchants.map((m) => (
                <div key={m.name} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-semibold text-sm text-fg">{m.name}</div>
                    <div className="text-xs text-muted">
                      {m.count} transaction{m.count === 1 ? "" : "s"}
                    </div>
                  </div>
                  <div className="font-bold text-sm text-fg">
                    {formatMoney(m.total, activeCurrency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
