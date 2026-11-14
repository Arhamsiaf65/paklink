import { api, refreshAccessToken } from "@/lib/api";
import { useAuthStore } from "@/store/use-auth-store";
import type { ChatTurn, CopilotEvent, EventBriefing } from "@/types/copilot";

export class CopilotRequestError extends Error {}

const copilotUrl = (eventId: string) => `${api.defaults.baseURL}/admin/events/${eventId}/copilot`;

const postQuestion = (eventId: string, messages: ChatTurn[], token: string | null, signal: AbortSignal) =>
  fetch(copilotUrl(eventId), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ messages }),
    credentials: "include",
    signal,
  });

/** Splits the response into its server-sent events and parses each JSON line. */
async function readEvents(body: ReadableStream<Uint8Array>, onEvent: (event: CopilotEvent) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });
    let boundary = pending.indexOf("\n\n");
    while (boundary !== -1) {
      const line = pending.slice(0, boundary).trim();
      pending = pending.slice(boundary + 2);
      if (line.startsWith("data: ")) onEvent(JSON.parse(line.slice(6)) as CopilotEvent);
      boundary = pending.indexOf("\n\n");
    }
  }
}

/**
 * Asks the Copilot a question and reports each streamed event as it arrives. Uses the in-memory access token like
 * the rest of the app, and recovers from an expired one with the refresh cookie, once.
 */
export async function streamCopilotAnswer(params: {
  eventId: string;
  messages: ChatTurn[];
  signal: AbortSignal;
  onEvent: (event: CopilotEvent) => void;
}): Promise<void> {
  const { eventId, messages, signal, onEvent } = params;
  let response = await postQuestion(eventId, messages, useAuthStore.getState().accessToken, signal);
  if (response.status === 401) response = await postQuestion(eventId, messages, await refreshAccessToken(), signal);

  if (!response.ok || !response.body) {
    const detail = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new CopilotRequestError(detail?.error ?? "The Copilot could not answer right now.");
  }
  await readEvents(response.body, onEvent);
}

export async function fetchEventBriefing(eventId: string, refresh: boolean): Promise<EventBriefing> {
  const response = await api.get(`/admin/events/${eventId}/briefing`, { params: refresh ? { refresh: 1 } : undefined });
  return response.data.data.briefing;
}
