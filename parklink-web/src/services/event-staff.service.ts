import { api } from "@/lib/api";

export type StaffRole = "GATEKEEPER" | "SECURITY" | "ORGANIZER";

export interface EventStaffMember {
  id: string;
  name: string;
  phoneNumber: string;
  role: StaffRole;
  user?: { userName: string };
  createdAt: string;
}

export interface NewEventStaffMember {
  name: string;
  phoneNumber: string;
  role: Exclude<StaffRole, "ORGANIZER">;
  password: string;
}

export const fetchEventStaff = async (eventId: string): Promise<EventStaffMember[]> =>
  (await api.get(`/admin/events/${eventId}/staff`)).data.data.staff ?? [];

export const createEventStaff = async (eventId: string, member: NewEventStaffMember): Promise<void> => {
  await api.post(`/admin/events/${eventId}/staff`, member);
};
