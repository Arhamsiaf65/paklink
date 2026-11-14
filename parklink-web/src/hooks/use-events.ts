"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { createEvent, fetchEvents, updateEvent, type EventDetailsUpdate, type NewEvent } from "@/services/event-dashboard.service";

const EVENTS_QUERY_KEY = ["events", "list"] as const;

export function useEvents() {
  return useQuery({ queryKey: EVENTS_QUERY_KEY, queryFn: fetchEvents });
}

/** Card events continue to Stripe; cash events are saved and wait for the platform to approve them. */
export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (event: NewEvent) => createEvent(event),
    onSuccess: ({ checkoutUrl }, event) => {
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
        return;
      }
      notify.success(`${event.name} registered. It goes live once payment is confirmed.`);
      return queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to register event.")),
  });
}

export function useUpdateEvent(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: EventDetailsUpdate) => updateEvent(eventId, changes),
    onSuccess: () => {
      notify.success("Event updated successfully");
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["events", eventId] }),
        queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY }),
      ]);
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to update event")),
  });
}
