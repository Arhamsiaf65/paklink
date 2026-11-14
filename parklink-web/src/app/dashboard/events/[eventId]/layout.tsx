import type { ReactNode } from "react";
import { CopilotPanel } from "@/components/ai/copilot-panel";

/** Every page of one event shares the Copilot: the floating assistant is one tap away wherever the organiser is. */
export default async function EventLayout({ children, params }: { children: ReactNode; params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return (
    <>
      {children}
      <CopilotPanel eventId={eventId} />
    </>
  );
}
