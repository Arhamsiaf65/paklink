import type { EventAccess, EventCapability, StaffDuty } from "@/services/event-access.service";

export type EventSectionKey = "overview" | "vehicles" | "gate" | "exit" | "parking" | "incidents" | "staff" | "settings";

export interface EventSection {
  key: EventSectionKey;
  /** Path under /dashboard/events/<id>; "" is the overview. */
  path: string;
  label: string;
  /** Who sees this screen. */
  isAllowed: (access: EventAccess) => boolean;
}

const has = (access: EventAccess, capability: EventCapability) => access.capabilities.includes(capability);
/** The organising organisation and its ORGANIZER staff run the whole event; gate and security staff do not. */
const runsTheEvent = (access: EventAccess) => access.role === "OWNER" || access.role === "ORGANIZER";

/** Every screen of an event, in menu order. Pure data plus pure checks, shared by the menu, the guard and My duties. */
export const EVENT_SECTIONS: readonly EventSection[] = [
  { key: "overview", path: "", label: "Overview", isAllowed: runsTheEvent },
  { key: "vehicles", path: "/vehicles", label: "Vehicles", isAllowed: runsTheEvent },
  { key: "gate", path: "/gate", label: "Gate", isAllowed: (access) => has(access, "gate") },
  // Staff who can admit cars mark exits on the Gate screen; the Exit screen is for those who only let cars out.
  { key: "exit", path: "/exit", label: "Exit", isAllowed: (access) => has(access, "exit") && !has(access, "gate") },
  { key: "parking", path: "/parking", label: "Parking", isAllowed: runsTheEvent },
  { key: "incidents", path: "/incidents", label: "Incidents", isAllowed: (access) => has(access, "incidents") },
  { key: "staff", path: "/staff", label: "Staff", isAllowed: (access) => has(access, "manage") },
  { key: "settings", path: "/settings", label: "Settings", isAllowed: (access) => has(access, "manage") },
];

export const eventBasePath = (eventId: string) => `/dashboard/events/${eventId}`;

/** Pure: the event screen a pathname is on, or null when it is not inside this event. */
export function sectionOfPath(eventId: string, pathname: string): EventSection | null {
  const base = eventBasePath(eventId);
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return null;
  const rest = pathname.slice(base.length);
  return EVENT_SECTIONS.find((section) => section.path !== "" && (rest === section.path || rest.startsWith(`${section.path}/`))) ?? EVENT_SECTIONS[0]!;
}

/** Pure: the screens this person may open, in menu order. */
export const allowedSections = (access: EventAccess): EventSection[] => EVENT_SECTIONS.filter((section) => section.isAllowed(access));

/** Pure: where this person lands when they open the event: the overview for organisers, their main tool for staff. */
export function homeSection(access: EventAccess): EventSection | null {
  return allowedSections(access)[0] ?? null;
}

/** Pure: a short description of what a staff role does, for My duties. */
export function describeRole(access: Pick<EventAccess, "role">): string {
  switch (access.role) {
    case "GATEKEEPER":
      return "Gatekeeper: admit cars, assign spaces and mark them out.";
    case "SECURITY":
      return "Security: find cars, let them out and handle reports.";
    case "ORGANIZER":
      return "Organiser: runs the event day to day.";
    case "OWNER":
      return "Owner of this event.";
  }
}

/** Pure: the access a staff duty gives, with the broadest of the person's roles at that event as their role. */
export function accessOfDuty(duty: StaffDuty): EventAccess {
  const role = (["ORGANIZER", "GATEKEEPER", "SECURITY"] as const).find((candidate) => duty.roles.includes(candidate)) ?? "SECURITY";
  return { role, capabilities: duty.capabilities };
}

/** Pure: whether a staff-only account may open this dashboard path (its duties, its events' screens, its account). */
export function isStaffPath(pathname: string, dutyEventIds: readonly string[]): boolean {
  if (["/dashboard/duties", "/dashboard/profile", "/dashboard/support"].some((path) => pathname === path || pathname.startsWith(`${path}/`))) return true;
  return dutyEventIds.some((eventId) => sectionOfPath(eventId, pathname) !== null);
}
