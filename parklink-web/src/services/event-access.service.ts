import { api } from "@/lib/api";
import type { StaffRole } from "@/services/event-staff.service";

/** Mirrors be/src/modules/events/event.access.ts. */
export type EventCapability = "view" | "manage" | "gate" | "exit" | "incidents";

/** OWNER: a member of the organising organisation. Otherwise the person's staff role at this event. */
export type EventAccessRole = "OWNER" | StaffRole;

export interface EventAccess {
  role: EventAccessRole;
  capabilities: EventCapability[];
}

export interface StaffDuty {
  event: { id: string; name: string; status: string; startsAt: string; endsAt: string };
  roles: StaffRole[];
  capabilities: EventCapability[];
}

export interface MyDuties {
  duties: StaffDuty[];
  /** Staff work is all this account does (no organisation, vehicle or order): it gets the minimal staff app. */
  staffOnly: boolean;
}

export const fetchEventAccess = async (eventId: string): Promise<EventAccess> =>
  (await api.get(`/admin/events/${eventId}/access`)).data.data.access;

export const fetchMyDuties = async (): Promise<MyDuties> => (await api.get("/admin/events/duties")).data.data;
