"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { ASSETS_QUERY_KEY } from "@/hooks/use-assets";
import { activateSticker, attachSticker, detachSticker, fetchStickerList, reportSticker } from "@/services/sticker.service";

/** Shared with the dashboard overview, which reads the same list. */
export const STICKERS_QUERY_KEY = ["stickers"] as const;

export function useStickers() {
  return useQuery({ queryKey: STICKERS_QUERY_KEY, queryFn: fetchStickerList });
}

/** A sticker change also changes which vehicles have a sticker, so both lists refresh. */
function useStickerMutation<TVariables>(action: (variables: TVariables) => Promise<void>, successText: string, failureText: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      notify.success(successText);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: STICKERS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ASSETS_QUERY_KEY }),
      ]);
    },
    onError: (error) => notify.error(getApiErrorMessage(error, failureText)),
  });
}

export const useActivateSticker = () => useStickerMutation(activateSticker, "Sticker activated.", "Failed to activate sticker.");

export const useAttachSticker = () =>
  useStickerMutation(
    ({ stickerId, assetId }: { stickerId: string; assetId: string }) => attachSticker(stickerId, assetId),
    "Sticker linked to your vehicle.",
    "Failed to attach sticker.",
  );

export const useDetachSticker = () => useStickerMutation(detachSticker, "Sticker detached.", "Failed to detach sticker.");

export const useReportSticker = () =>
  useStickerMutation(reportSticker, "Sticker reported and deactivated.", "Failed to report sticker.");
