"use client";

import { useMutation } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { confirmEventRegistration, requestEventRegistration, type RegistrationRequest } from "@/services/event-registration.service";

export function useRequestEventRegistration(publicToken: string) {
  return useMutation({
    mutationFn: (request: RegistrationRequest) => requestEventRegistration(publicToken, request),
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not send the code. Please try again.")),
  });
}

export function useConfirmEventRegistration(publicToken: string) {
  return useMutation({
    mutationFn: ({ registrationId, code }: { registrationId: string; code: string }) => confirmEventRegistration(publicToken, registrationId, code),
    onError: (error) => notify.error(getApiErrorMessage(error, "That code did not work. Check it and try again.")),
  });
}
