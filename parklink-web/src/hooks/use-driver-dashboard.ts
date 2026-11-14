"use client";

import { useQueries } from "@tanstack/react-query";
import { dayKey } from "@/lib/dates";
import {
  fetchActivity,
  fetchAssets,
  fetchOrders,
  fetchStickers,
  type DriverAsset,
  type DriverInteraction,
  type DriverOrder,
  type DriverSticker,
} from "@/services/driver-dashboard.service";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
// Scans can arrive at any moment, so the overview refreshes itself.
const DASHBOARD_REFRESH_MS = 20_000;

export const isOpenChat = (interaction: DriverInteraction, now = Date.now()) =>
  interaction.status === "ACTIVE" &&
  interaction.ownerToken !== null &&
  (interaction.expiresAt === null || new Date(interaction.expiresAt).getTime() > now);

export interface DriverDashboard {
  vehicles: number;
  vehiclesWithSticker: number;
  vehiclesWithoutSticker: number;
  stickers: { active: number; ready: number; lost: number; activeUnattached: number; total: number };
  scansThisWeek: number;
  scansToday: number;
  openChats: DriverInteraction[];
  pendingOrders: { cashDue: number; cardProcessing: number };
  recentActivity: DriverInteraction[];
  /** Every interaction, newest first, for period summaries. */
  interactions: DriverInteraction[];
}

export type DashboardPeriod = "7d" | "30d" | "all";

const PERIOD_MS: Record<Exclude<DashboardPeriod, "all">, number> = { "7d": WEEK_MS, "30d": 30 * 24 * 60 * 60 * 1000 };

export interface PeriodActivity {
  /** Every scan that reached the owner (messages, call requests, event incidents). */
  scans: number;
  messages: number;
  incidents: number;
}

/** Pure: what happened in the chosen period. */
export function summarizePeriodActivity(interactions: DriverInteraction[], period: DashboardPeriod, now = Date.now()): PeriodActivity {
  const inPeriod =
    period === "all" ? interactions : interactions.filter((interaction) => now - new Date(interaction.createdAt).getTime() < PERIOD_MS[period]);
  return {
    scans: inPeriod.length,
    messages: inPeriod.filter((interaction) => interaction.type === "MESSAGE").length,
    incidents: inPeriod.filter((interaction) => interaction.type === "EVENT_INCIDENT").length,
  };
}

/** Pure: turns the driver's raw records into the numbers the dashboard shows. */
export function summarizeDriverDashboard(
  assets: DriverAsset[],
  stickers: DriverSticker[],
  orders: DriverOrder[],
  activity: DriverInteraction[],
  now = Date.now(),
): DriverDashboard {
  const vehicles = assets.filter((asset) => asset.vehicle !== null);
  const vehiclesWithSticker = vehicles.filter((asset) => asset.stickers.length > 0).length;
  const today = dayKey(new Date(now));
  const thisWeek = activity.filter((interaction) => now - new Date(interaction.createdAt).getTime() < WEEK_MS);
  const pending = orders.filter((order) => order.status === "PENDING");

  return {
    vehicles: vehicles.length,
    vehiclesWithSticker,
    vehiclesWithoutSticker: vehicles.length - vehiclesWithSticker,
    stickers: {
      active: stickers.filter((sticker) => sticker.status === "ACTIVE").length,
      ready: stickers.filter((sticker) => sticker.status === "AVAILABLE").length,
      lost: stickers.filter((sticker) => sticker.status === "REPORTED" || sticker.status === "INACTIVE").length,
      activeUnattached: stickers.filter((sticker) => sticker.status === "ACTIVE" && sticker.assetId === null).length,
      total: stickers.length,
    },
    scansThisWeek: thisWeek.length,
    scansToday: thisWeek.filter((interaction) => dayKey(interaction.createdAt) === today).length,
    openChats: activity.filter((interaction) => isOpenChat(interaction, now)),
    pendingOrders: {
      cashDue: pending.filter((order) => order.paymentMethod === "COD").length,
      cardProcessing: pending.filter((order) => order.paymentMethod === "STRIPE").length,
    },
    recentActivity: activity.slice(0, 12),
    interactions: activity,
  };
}

export function useDriverDashboard() {
  return useQueries({
    queries: [
      { queryKey: ["assets"], queryFn: fetchAssets, refetchInterval: DASHBOARD_REFRESH_MS },
      { queryKey: ["stickers"], queryFn: fetchStickers, refetchInterval: DASHBOARD_REFRESH_MS },
      { queryKey: ["orders"], queryFn: fetchOrders, refetchInterval: DASHBOARD_REFRESH_MS },
      { queryKey: ["activity"], queryFn: fetchActivity, refetchInterval: DASHBOARD_REFRESH_MS },
    ],
    combine: ([assets, stickers, orders, activity]) => ({
      isLoading: assets.isLoading || stickers.isLoading || orders.isLoading || activity.isLoading,
      isError: assets.isError || stickers.isError || orders.isError || activity.isError,
      refetch: () => {
        void Promise.all([assets.refetch(), stickers.refetch(), orders.refetch(), activity.refetch()]);
      },
      data:
        assets.data && stickers.data && orders.data && activity.data
          ? summarizeDriverDashboard(assets.data, stickers.data, orders.data, activity.data)
          : undefined,
    }),
  });
}
