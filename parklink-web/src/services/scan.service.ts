import type { Coordinates } from "@/lib/geolocation";
import { api } from "@/lib/api";
import type { FrameReading } from "@/lib/plate-consensus";

/** What a stranger who scanned a sticker is allowed to know and do. */
export interface ScanTarget {
  id: string;
  type: string;
  registrationNumber: string | null;
  allowCalls: boolean;
  allowMessages: boolean;
  allowEmergencyAlerts: boolean;
}

/** One camera frame for a public screen: only the plates read from it, never who they belong to. */
export async function readPlateFrame(frame: File): Promise<FrameReading> {
  const body = new FormData();
  body.append("image", frame);
  const response = await api.post("/scan/read-plate", body, { headers: { "Content-Type": "multipart/form-data" } });
  return { plates: response.data.data.plates ?? [], match: null };
}

export type AlertType = "blocking" | "collision" | "headlights" | "security";
export type AlertMethod = "emergency";

export const fetchScanTarget = async (identifier: string): Promise<ScanTarget> => (await api.get(`/scan/${identifier}`)).data;

/** Opens an anonymous chat with the owner; returns the scanner's private chat token. */
export async function startContactSession(identifier: string, customMessage: string, location?: Coordinates | null): Promise<string> {
  const response = await api.post("/contact-session/initiate", { identifier, customMessage, ...(location ? { location } : {}) });
  const scannerToken: unknown = response.data?.scannerToken;
  if (typeof scannerToken !== "string" || scannerToken.length === 0) {
    throw new Error("The chat could not be opened. Please try again.");
  }
  return scannerToken;
}

export const sendScanAlert = async (identifier: string, alertType: AlertType, method: AlertMethod, location?: Coordinates | null): Promise<void> => {
  await api.post(`/scan/${identifier}/alert`, { alertType, method, ...(location ? { location } : {}) });
};
