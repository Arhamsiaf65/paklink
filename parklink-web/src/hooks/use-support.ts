"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { createSupportRequest, fetchSupportRequests } from "@/services/support.service";

const SUPPORT_KEY = ["support-requests"] as const;

export const useSupportRequests = () => useQuery({ queryKey: SUPPORT_KEY, queryFn: fetchSupportRequests });

/** Sends a request to PakLink support and refreshes the list. */
export function useCreateSupportRequest(onSent?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSupportRequest,
    onSuccess: () => {
      notify.success("Request sent. We will reply here and by text message.");
      onSent?.();
      return queryClient.invalidateQueries({ queryKey: SUPPORT_KEY });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not send your request. Please try again.")),
  });
}
