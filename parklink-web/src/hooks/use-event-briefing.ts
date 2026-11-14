"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { fetchEventBriefing } from "@/services/copilot.service";

const briefingKey = (eventId: string) => ["events", eventId, "briefing"] as const;
/** The server keeps a briefing for five minutes; the page does not need to ask more often than that. */
const BRIEFING_STALE_MS = 5 * 60_000;

export function useEventBriefing(eventId: string) {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const query = useQuery({
    queryKey: briefingKey(eventId),
    queryFn: () => fetchEventBriefing(eventId, false),
    enabled: Boolean(eventId),
    staleTime: BRIEFING_STALE_MS,
    retry: false,
  });

  /** Asks for a fresh briefing, skipping the server's five-minute cache. */
  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      queryClient.setQueryData(briefingKey(eventId), await fetchEventBriefing(eventId, true));
    } catch (error) {
      notify.error(getApiErrorMessage(error, "Could not refresh the briefing."));
    } finally {
      setIsRefreshing(false);
    }
  }, [eventId, queryClient]);

  return { ...query, refresh, isRefreshing };
}
