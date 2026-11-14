import { api } from "@/lib/api";

export interface VehicleDetails {
  id: string;
  registrationNumber: string;
  make: string | null;
  model: string | null;
  color: string | null;
}

/** Something a sticker can protect; today always a vehicle. */
export interface Asset {
  id: string;
  type: string;
  name: string;
  createdAt: string;
  allowCalls: boolean;
  allowMessages: boolean;
  allowEmergencyAlerts: boolean;
  vehicle: VehicleDetails | null;
  stickers: { id: string }[];
}

export interface NewVehicle {
  name: string;
  registrationNumber: string;
  make?: string;
  model?: string;
  color?: string;
}

export type AssetPrivacySettings = Pick<Asset, "allowCalls" | "allowMessages" | "allowEmergencyAlerts">;

export const fetchAssetList = async (): Promise<Asset[]> => (await api.get("/assets")).data.assets ?? [];

export const createVehicle = async (vehicle: NewVehicle): Promise<void> => {
  await api.post("/assets/vehicle", vehicle);
};

export const deleteAsset = async (assetId: string): Promise<void> => {
  await api.delete(`/assets/${assetId}`);
};

export const updateAssetSettings = async (assetId: string, settings: AssetPrivacySettings): Promise<void> => {
  await api.patch(`/assets/${assetId}/settings`, settings);
};
