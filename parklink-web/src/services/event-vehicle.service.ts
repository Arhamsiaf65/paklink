import { api } from "@/lib/api";
import type { FrameReading, PlateRead } from "@/lib/plate-consensus";
import type { EventVehicle } from "@/types/event-vehicle";
import type { ParkingAreaDraft, ParkingLayout } from "@/types/parking";

/** A VIP the organiser registers ahead of the event; every other car is admitted at the gate. */
export interface NewEventVehicle {
  plateNumber: string;
  vehicleCode?: string;
  eventPhone?: string;
}

/** Where a scanned plate stands in this event. */
export type PlateState = "new" | "vip-expected" | "parked" | "ambiguous";

/** What the OCR service read from a plate photo, and what the event already knows about that car. */
export interface PlateScanResult {
  ocr: { success: boolean; text: string | null; plate?: string; plates?: PlateRead[] };
  state: PlateState;
  vehicle: EventVehicle | null;
  matchCount: number;
}

export interface EntryRequest {
  plateNumber: string;
  eventPhone?: string;
  rememberDriver?: boolean;
}

export type RecognisedVia = "vip" | "pre_registered" | "paklink_owner" | "known_driver";

export type EntryOutcome =
  | { status: "phone_needed" }
  | { status: "code_sent"; entryId: string; maskedPhone: string }
  | { status: "recognised"; entryId: string; maskedPhone: string; via: RecognisedVia };

export const fetchEventVehicles = async (eventId: string): Promise<EventVehicle[]> =>
  (await api.get(`/admin/events/${eventId}/vehicles`)).data.data.vehicles ?? [];

export const registerEventVehicle = async (eventId: string, vehicle: NewEventVehicle): Promise<void> => {
  await api.post(`/admin/events/${eventId}/vehicles`, vehicle);
};

export const requestGateEntry = async (eventId: string, request: EntryRequest): Promise<EntryOutcome> =>
  (await api.post(`/admin/events/${eventId}/gate/entry`, request)).data.data;

/** Parks the car. `code` is the one the driver received; a recognised car needs none. */
export const confirmGateEntry = async (eventId: string, entryId: string, code?: string): Promise<EventVehicle> =>
  (await api.post(`/admin/events/${eventId}/gate/entry/${entryId}/confirm`, code ? { code } : {})).data.data.vehicle;

/** Organiser only: admits a car without a code (e.g. the SMS gateway is down); the reason is kept on the visit. */
export const overrideGateEntry = async (eventId: string, input: { plateNumber: string; eventPhone?: string; reason: string }): Promise<EventVehicle> =>
  (await api.post(`/admin/events/${eventId}/gate/entry/override`, input)).data.data.vehicle;

export const fetchParking = async (eventId: string): Promise<ParkingLayout> => {
  const { areas, layoutLocked } = (await api.get(`/admin/events/${eventId}/parking`)).data.data;
  return { areas: areas ?? [], layoutLocked: Boolean(layoutLocked) };
};

/** Saves the redrawn layout; areas that already exist carry their id. */
export const saveParkingLayout = async (eventId: string, areas: ParkingAreaDraft[]): Promise<ParkingLayout> =>
  (
    await api.put(`/admin/events/${eventId}/parking`, {
      areas: areas.map(({ id, name, rowSlotCounts, posX, posY }) => ({ id, name: name.trim(), rowSlotCounts, posX, posY })),
    })
  ).data.data;

export const exitGate = async (eventId: string, visitId: string): Promise<EventVehicle> =>
  (await api.post(`/admin/events/${eventId}/gate/exit`, { visitId })).data.data.vehicle;

/** One camera frame for the gate: the plates in it, and what the event knows about the best one. */
export async function scanPlateFrame(eventId: string, frame: File): Promise<FrameReading> {
  const scan = await scanPlatePhoto(eventId, frame);
  return { plates: scan.ocr.plates ?? [], match: { state: scan.state, vehicle: scan.vehicle } };
}

export async function scanPlatePhoto(eventId: string, photo: File): Promise<PlateScanResult> {
  const body = new FormData();
  body.append("image", photo);
  const response = await api.post(`/admin/events/${eventId}/gate/scan-plate`, body, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data.data;
}

/** The "forget me" link in a driver's text message: deletes the remembered number and plate. */
export async function forgetRememberedDriver(token: string): Promise<void> {
  await api.post(`/public/drivers/forget/${token}`);
}
