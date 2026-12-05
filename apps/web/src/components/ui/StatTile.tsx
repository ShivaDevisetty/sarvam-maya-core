import type { ReactNode } from "react";
import { Card, type CardTint } from "./Card";
import { Sparkline } from "./Sparkline";
import { LiveNumber } from "./LiveNumber";
import { formatMoney } from "@/lib/bankingSections";

export function StatTile({
  label,
  value,
  sublabel,
  trend,
  tint = "white",
  icon,
  sparkline,
  sparklineColor,
  amount,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  trend?: string;
  tint?: CardTint;
  icon?: ReactNode;
  sparkline?: number[];
  sparklineColor?: string;
  // A money total that counts up (and drifts in demo mode); `value` is shown when it is absent.
  amount?: { value: number; currency: string };
}) {
  return (
    <Card tint={tint} padding="compact" className="min-h-32">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        {icon}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="text-3xl font-bold tracking-tight">{amount ? <LiveNumber id={`tile:${label}`} value={amount.value} format={(v) => formatMoney(v, amount.currency)} /> : value}</p>
        {sparkline && sparkline.length >= 2 && (
          <Sparkline data={sparkline} color={sparklineColor} width={80} height={26} className="shrink-0" />
        )}
      </div>
      {(trend || sublabel) && (
        <p className="mt-1 text-xs text-muted">
          {trend && <span className="me-1 font-semibold text-income">{trend}</span>}
          {sublabel}
        </p>
      )}
    </Card>
  );
}
