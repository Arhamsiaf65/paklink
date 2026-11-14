/**
 * Calls leave a SYSTEM message in the chat whose content is a code written by the backend
 * (be/src/modules/calls/call.service.ts): "call:missed", "call:declined" or "call:ended:<seconds>".
 */
export type CallEvent = { kind: "missed" } | { kind: "declined" } | { kind: "ended"; seconds: number };

const ENDED_PREFIX = "call:ended:";

export function parseCallEvent(content: string | null | undefined): CallEvent | null {
  if (!content) return null;
  if (content === "call:missed") return { kind: "missed" };
  if (content === "call:declined") return { kind: "declined" };
  if (!content.startsWith(ENDED_PREFIX)) return null;

  const seconds = Number(content.slice(ENDED_PREFIX.length));
  return Number.isFinite(seconds) ? { kind: "ended", seconds } : null;
}

/** "0:07", "2:05", "1:02:05" */
export function formatCallDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

/** How a call reads in the chat for the person looking at it. */
export function describeCallEvent(event: CallEvent, placedByMe: boolean): string {
  if (event.kind === "ended") return `Voice call · ${formatCallDuration(event.seconds)}`;
  if (event.kind === "declined") return placedByMe ? "Your call was declined" : "You declined a call";
  return placedByMe ? "No answer to your call" : "Missed call";
}
