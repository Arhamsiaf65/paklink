"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchEventDashboard } from "@/services/event-dashboard.service";

// Gate entries and incident reports arrive during the event, so the command center refreshes itself.
const DASHBOARD_REFRESH_MS = 15_000;

export function useEventDashboard(eventId: string) {
  return useQuery({
    queryKey: ["events", eventId, "dashboard"],
    queryFn: () => fetchEventDashboard(eventId),
    enabled: Boolean(eventId),
    refetchInterval: DASHBOARD_REFRESH_MS,
  });
}
