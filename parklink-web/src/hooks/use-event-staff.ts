"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { createEventStaff, fetchEventStaff, type NewEventStaffMember } from "@/services/event-staff.service";

const staffKey = (eventId: string) => ["events", eventId, "staff"] as const;

export function useEventStaff(eventId: string) {
  return useQuery({ queryKey: staffKey(eventId), queryFn: () => fetchEventStaff(eventId), enabled: Boolean(eventId) });
}

export function useCreateEventStaff(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (member: NewEventStaffMember) => createEventStaff(eventId, member),
    onSuccess: (_, member) => {
      notify.success(`Account created for ${member.name}.`);
      return queryClient.invalidateQueries({ queryKey: staffKey(eventId) });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to create staff account.")),
  });
}
