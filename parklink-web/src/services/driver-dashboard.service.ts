import { api } from "@/lib/api";

export interface DriverAsset {
  id: string;
  name: string;
  type: string;
  vehicle: { registrationNumber: string; make: string | null; model: string | null } | null;
  stickers: { id: string }[];
}

export interface DriverSticker {
  id: string;
  code: string;
  status: "AVAILABLE" | "ACTIVE" | "INACTIVE" | "REPORTED";
  assetId: string | null;
}

export interface DriverOrder {
  id: string;
  status: "PENDING" | "PAID" | "PROCESSING" | "COMPLETED";
  paymentMethod: "STRIPE" | "COD";
  createdAt: string;
}

export interface InteractionCall {
  id: string;
  status: "RINGING" | "ACCEPTED" | "REJECTED" | "MISSED" | "ENDED";
  /** Who rang: the person who scanned, or the owner calling back. */
  callerRole: "SCANNER" | "OWNER";
  startedAt: string | null;
  answeredAt: string | null;
  endedAt: string | null;
}

/** Someone scanned one of the driver's stickers (or reported their car at an event). */
export interface DriverInteraction {
  id: string;
  type: "MESSAGE" | "CALL" | "EVENT_INCIDENT";
  status: "ACTIVE" | "CLOSED" | "EXPIRED";
  createdAt: string;
  expiresAt: string | null;
  ownerToken: string | null;
  /** Voice calls placed in this conversation, oldest first. */
  callSessions: InteractionCall[];
  sticker: { code: string; asset: { name: string; vehicle: { registrationNumber: string } | null } | null } | null;
}

export const fetchAssets = async (): Promise<DriverAsset[]> => (await api.get("/assets")).data.assets;
export const fetchStickers = async (): Promise<DriverSticker[]> => (await api.get("/stickers")).data.stickers;
export const fetchOrders = async (): Promise<DriverOrder[]> => (await api.get("/orders")).data.orders;
export const fetchActivity = async (): Promise<DriverInteraction[]> => (await api.get("/users/activity")).data.activity;
