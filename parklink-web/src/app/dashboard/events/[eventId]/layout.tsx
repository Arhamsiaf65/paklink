import type { ReactNode } from "react";
import { EventAccessGuard } from "@/components/events/event-access-guard";

/**
 * Every page of one event goes through the access guard: organisers get every screen and the Copilot, gate and
 * security staff only the screens of their role.
 */
export default async function EventLayout({ children, params }: { children: ReactNode; params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventAccessGuard eventId={eventId}>{children}</EventAccessGuard>;
}
