import { api } from "@/lib/api";

export type StickerStatus = "AVAILABLE" | "ACTIVE" | "INACTIVE" | "REPORTED";

export interface Sticker {
  id: string;
  code: string;
  status: StickerStatus;
  plan: "SIMPLE" | "PRO" | "PREMIUM";
  purchasedAt: string;
  activatedAt: string | null;
  assetId: string | null;
  /** The order that brought this sticker, with where its parcel is; null for stickers from before orders were linked. */
  order?: { id: string; status: string; fulfilment: "NEW" | "PRINTED" | "DISPATCHED" | "DELIVERED"; courier: string | null; trackingNumber: string | null } | null;
  asset: {
    name: string;
    type: string;
    vehicle?: { registrationNumber: string } | null;
  } | null;
}

export const fetchStickerList = async (): Promise<Sticker[]> => (await api.get("/stickers")).data.stickers ?? [];

export const activateSticker = async (stickerId: string): Promise<void> => {
  await api.post(`/stickers/${stickerId}/activate`);
};

export const attachSticker = async (stickerId: string, assetId: string): Promise<void> => {
  await api.post(`/stickers/${stickerId}/attach`, { assetId });
};

export const detachSticker = async (stickerId: string): Promise<void> => {
  await api.post(`/stickers/${stickerId}/detach`);
};

export const reportSticker = async (stickerId: string): Promise<void> => {
  await api.post(`/stickers/${stickerId}/report`);
};
