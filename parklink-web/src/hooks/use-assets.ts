"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import {
  createVehicle,
  deleteAsset,
  fetchAssetList,
  updateAssetSettings,
  type Asset,
  type AssetPrivacySettings,
  type NewVehicle,
} from "@/services/asset.service";

/** Shared with the dashboard overview, which reads the same list. */
export const ASSETS_QUERY_KEY = ["assets"] as const;

export function useAssets() {
  return useQuery({ queryKey: ASSETS_QUERY_KEY, queryFn: fetchAssetList });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vehicle: NewVehicle) => createVehicle(vehicle),
    onSuccess: (_, vehicle) => {
      notify.success(`${vehicle.registrationNumber.toUpperCase()} added to your vehicles.`);
      return queryClient.invalidateQueries({ queryKey: ASSETS_QUERY_KEY });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to add vehicle.")),
  });
}

export function useDeleteAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (assetId: string) => deleteAsset(assetId),
    onSuccess: () => {
      notify.success("Vehicle removed.");
      return queryClient.invalidateQueries({ queryKey: ASSETS_QUERY_KEY });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to delete vehicle.")),
  });
}

/** Flips a privacy switch immediately and rolls back if the server refuses. */
export function useUpdateAssetSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ assetId, settings }: { assetId: string; settings: AssetPrivacySettings }) => updateAssetSettings(assetId, settings),
    onMutate: async ({ assetId, settings }) => {
      await queryClient.cancelQueries({ queryKey: ASSETS_QUERY_KEY });
      const previous = queryClient.getQueryData<Asset[]>(ASSETS_QUERY_KEY);
      queryClient.setQueryData<Asset[]>(ASSETS_QUERY_KEY, (assets) =>
        assets?.map((asset) => (asset.id === assetId ? { ...asset, ...settings } : asset)),
      );
      return { previous };
    },
    onError: (error, _, context) => {
      queryClient.setQueryData(ASSETS_QUERY_KEY, context?.previous);
      notify.error(getApiErrorMessage(error, "Failed to update settings."));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ASSETS_QUERY_KEY }),
  });
}
