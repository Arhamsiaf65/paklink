"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchEventAccess, fetchMyDuties } from "@/services/event-access.service";
import { useAuthStore } from "@/store/use-auth-store";

/** Roles change rarely; a few minutes of caching keeps every page of an event from asking again. */
const ACCESS_STALE_MS = 5 * 60 * 1000;

/** What the signed-in user may do at this event (their role and capabilities). */
export function useEventAccess(eventId: string) {
  return useQuery({
    queryKey: ["events", eventId, "access"],
    queryFn: () => fetchEventAccess(eventId),
    enabled: Boolean(eventId),
    staleTime: ACCESS_STALE_MS,
  });
}

/** The events the user works at as staff, and whether they get the minimal staff app. */
export function useMyDuties() {
  const signedIn = useAuthStore((state) => Boolean(state.accessToken));
  return useQuery({ queryKey: ["events", "duties"], queryFn: fetchMyDuties, enabled: signedIn, staleTime: ACCESS_STALE_MS });
}
