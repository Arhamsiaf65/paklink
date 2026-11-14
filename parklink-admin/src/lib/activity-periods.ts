import type { DailyActivity, LiveEventCounts, PlatformSnapshot } from "@/services/overview.service";

export type ActivityPeriod = "7d" | "30d" | "all";

export const PERIOD_OPTIONS: { value: ActivityPeriod; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "all", label: "All time" },
];

/** Completes "What is happening on PakLink …". */
export const PERIOD_PHRASE: Record<ActivityPeriod, string> = {
  "7d": "in the last 7 days",
  "30d": "in the last 30 days",
  all: "since launch",
};

export interface PeriodSummary {
  revenue: number;
  orders: number;
  paidOrders: number;
  newUsers: number;
  /** Distinct events that ran during the period. */
  liveEvents: number;
}

const sumLast = (days: DailyActivity[], field: keyof Omit<DailyActivity, "date">, count: number) =>
  days.slice(-count).reduce((total, day) => total + day[field], 0);

/** Pure: platform figures for the chosen period, from the overview API's daily series and totals. */
export function summarizePeriod(days: DailyActivity[], liveEvents: LiveEventCounts, platform: PlatformSnapshot, period: ActivityPeriod): PeriodSummary {
  if (period === "all") {
    const { totals } = platform;
    return { revenue: totals.revenue, orders: totals.orders, paidOrders: totals.paidOrders, newUsers: totals.users, liveEvents: totals.events };
  }
  const length = period === "7d" ? 7 : 30;
  return {
    revenue: sumLast(days, "revenue", length),
    orders: sumLast(days, "orders", length),
    paidOrders: sumLast(days, "paidOrders", length),
    newUsers: sumLast(days, "newUsers", length),
    liveEvents: period === "7d" ? liveEvents.last7Days : liveEvents.last30Days,
  };
}
