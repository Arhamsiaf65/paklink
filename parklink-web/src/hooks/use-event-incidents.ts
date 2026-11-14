"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { getApiErrorMessage } from "@/lib/api-error";
import { fetchEventIncidents, resolveEventIncident } from "@/services/incident.service";

const incidentsKey = (eventId: string) => ["events", eventId, "incidents"] as const;

// New reports arrive while the page is open, so the feed refreshes itself.
const INCIDENT_REFRESH_MS = 15_000;

export function useEventIncidents(eventId: string) {
  return useQuery({
    queryKey: incidentsKey(eventId),
    queryFn: () => fetchEventIncidents(eventId),
    enabled: Boolean(eventId),
    refetchInterval: INCIDENT_REFRESH_MS,
  });
}

export function useResolveIncident(eventId: string, onResolved: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ incidentId, managementNotes }: { incidentId: string; managementNotes: string }) =>
      resolveEventIncident(eventId, incidentId, managementNotes),
    onSuccess: () => {
      notify.success("Incident marked as resolved.");
      // Also refreshes the event dashboard, whose counts and feed include incidents.
      queryClient.invalidateQueries({ queryKey: ["events", eventId] });
      onResolved();
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not resolve the incident.")),
  });
}
