"use client";

import { useMutation } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { suggestReplies, translateLastMessage } from "@/services/contact-session.service";

/** On-demand only (each tap can cost a model call and sends the chat text to a hosted model), for the owner's chat. */
export function useReplyAssist(ownerToken: string) {
  const suggest = useMutation({
    mutationFn: () => suggestReplies(ownerToken),
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not suggest replies.")),
  });
  const translate = useMutation({
    mutationFn: () => translateLastMessage(ownerToken),
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not translate that message.")),
  });
  return { suggest, translate };
}
