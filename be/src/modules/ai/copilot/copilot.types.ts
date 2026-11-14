import type { EventCapability } from "../../events/event.access.js";

/** Rich answer pieces the web page draws as cards and charts. Built from tool results by our code, never written by the model. */
export type CopilotBlock =
    | { type: "stats"; tiles: { label: string; value: number | string; hint?: string }[] }
    | { type: "hourly"; title: string; buckets: { label: string; count: number }[] }
    | { type: "incidents"; items: { id: string; severity: string; status: string; plate: string; slot: string | null; summary: string; minutesAgo: number }[] }
    | { type: "vehicles"; items: { plate: string; status: string; slot: string | null; enteredAt: string | null; exitedAt: string | null }[] }
    | { type: "activity"; items: { plate: string; action: "entered" | "left"; slot: string | null; at: string }[] };

/** What the page receives, one JSON object per server-sent event. */
export type CopilotEvent =
    | { type: "meta"; mode: "live" | "offline"; reason?: string }
    | { type: "tool"; id: string; name: string; label: string; status: "running" | "done" | "denied" | "failed" }
    | { type: "block"; block: CopilotBlock }
    | { type: "text"; delta: string }
    | { type: "done" }
    | { type: "error"; message: string };

/** A tool's answer: the facts for the model, and optionally a block for the page. */
export interface ToolOutput {
    data: unknown;
    block?: CopilotBlock;
}

export interface CopilotToolDefinition {
    name: string;
    /** What the model is told the tool does. */
    description: string;
    /** Shown on the page while the tool runs, e.g. "Reading open incidents...". */
    label: string;
    /** What the caller must be allowed to do in the event before this tool answers. */
    capability: EventCapability;
}

export interface ChatMessage {
    role: "user" | "assistant";
    text: string;
}
