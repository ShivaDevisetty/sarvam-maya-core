// Chart styles offered by StyleChartCard. Exactly six: Pie and Column were cut as duplicates of Doughnut
// and Bar Graph. No React here, so the preferences API can validate against it.
export const CHART_STYLES = [["doughnut", "Doughnut"], ["bar", "Bar Graph"], ["stacked", "Stacked Bar"], ["line", "Line Chart"], ["gauge", "Gauges"], ["sankey", "Sankey"]] as const;
export type ChartStyle = (typeof CHART_STYLES)[number][0];
export const CHART_STYLE_IDS = CHART_STYLES.map(([id]) => id) as readonly ChartStyle[];

// Modules that remember a style per user (User.chartStyles), so each can differ.
export const CHART_MODULES = ["banking", "expenses", "fitness"] as const;
export type ChartModule = (typeof CHART_MODULES)[number];

export const toChartStyle = (value: unknown): ChartStyle => (CHART_STYLE_IDS as readonly unknown[]).includes(value) ? (value as ChartStyle) : "doughnut";
