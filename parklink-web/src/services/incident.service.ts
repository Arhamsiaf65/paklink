import { api } from "@/lib/api";

export type IncidentSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type IncidentStatus =
  | "OPEN"
  | "DRIVER_NOTIFIED"
  | "DRIVER_RESPONDED"
  | "ESCALATED"
  | "RESOLVED"
  | "CANCELLED";

export interface EventIncident {
  id: string;
  category: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  description: string;
  aiSummary: string | null;
  managementNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  eventVehicle: {
    vehicleCode: string | null;
    plateNumber: string;
    eventPhone: string | null;
    /** Where the car is parked, so staff can walk to it. */
    slot: { label: string } | null;
  };
}

export const CLOSED_INCIDENT_STATUSES: ReadonlySet<IncidentStatus> = new Set(["RESOLVED", "CANCELLED"]);

export async function fetchEventIncidents(eventId: string): Promise<EventIncident[]> {
  const response = await api.get(`/admin/events/${eventId}/incidents`);
  return response.data.data.incidents;
}

export async function resolveEventIncident(
  eventId: string,
  incidentId: string,
  managementNotes: string,
): Promise<EventIncident> {
  const response = await api.patch(`/admin/events/${eventId}/incidents/${incidentId}/resolve`, {
    managementNotes: managementNotes.trim() || undefined,
  });
  return response.data.data.incident;
}

/** A guest reports a problem with a car at an event; returns the token for their anonymous chat. */
/** `vehicle` is what the guest typed: a number plate or the parking space number (e.g. A-3-07). */
export async function reportEventIncident(publicToken: string, vehicle: string, description: string): Promise<{ reporterToken: string }> {
  const response = await api.post(`/public/events/${publicToken}/incidents`, { vehicle, description });
  return { reporterToken: response.data.data.reporterToken };
}
