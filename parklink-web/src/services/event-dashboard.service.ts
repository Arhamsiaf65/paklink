import { api } from "@/lib/api";
import type { ParkingAreaDraft } from "@/types/parking";
import type { IncidentSeverity, IncidentStatus } from "@/services/incident.service";

export interface EventDetails {
  id: string;
  name: string;
  description: string | null;
  status: string;
  publicToken: string;
  paymentMethod: "STRIPE" | "COD";
  paymentStatus: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  price: number;
}

export interface EventStats {
  capacity: number;
  /** Cars inside right now. */
  occupied: number;
  available: number;
  /** Every car that came in, including those that left. */
  totalEntries: number;
  exited: number;
  vipsExpected: number;
  /** Cars inside whose driver number was never confirmed with a code. */
  unverifiedContacts: number;
  totalIncidents: number;
  escalatedIncidents: number;
  resolvedIncidents: number;
}

export interface RecentEntry {
  id: string;
  vehicleCode: string | null;
  plateNumber: string;
  slot: { label: string } | null;
  entryTime: string | null;
}

export interface RecentIncident {
  id: string;
  description: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  createdAt: string;
  eventVehicle: { plateNumber: string; slot: { label: string } | null };
}

export interface EventDashboard {
  event: EventDetails;
  stats: EventStats;
  summary: string;
  recentEntries: RecentEntry[];
  recentIncidents: RecentIncident[];
}

export async function fetchEventDashboard(eventId: string): Promise<EventDashboard> {
  const response = await api.get(`/admin/events/${eventId}/dashboard`);
  return response.data.data;
}

export interface NewEvent {
  name: string;
  /** ISO timestamps. */
  startsAt: string;
  endsAt: string;
  description?: string;
  /** The parking layout; its total number of spaces is the event's capacity. */
  areas: Pick<ParkingAreaDraft, "name" | "rowSlotCounts" | "posX" | "posY">[];
  paymentMethod: EventDetails["paymentMethod"];
}

/** Events the signed-in organiser runs. */
export async function fetchEvents(): Promise<EventDetails[]> {
  const response = await api.get("/admin/events");
  return response.data.data.events ?? [];
}

/** Creates the event; card payments come back with a Stripe checkout URL to send the organiser to. */
export async function createEvent(event: NewEvent): Promise<{ checkoutUrl?: string }> {
  const response = await api.post("/admin/events", event);
  return { checkoutUrl: response.data?.data?.checkoutUrl };
}

export interface EventDetailsUpdate {
  name: string;
  description: string | null;
}

export async function updateEvent(eventId: string, changes: EventDetailsUpdate): Promise<void> {
  await api.patch(`/admin/events/${eventId}`, changes);
}
