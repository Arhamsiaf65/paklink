/** Rich answer pieces the server builds from its tools' results (never written by the model). Mirrors be/src/modules/ai/copilot/copilot.types.ts. */
export type CopilotBlock =
  | { type: "stats"; tiles: { label: string; value: number | string; hint?: string }[] }
  | { type: "hourly"; title: string; buckets: { label: string; count: number }[] }
  | { type: "incidents"; items: { id: string; severity: string; status: string; plate: string; slot: string | null; summary: string; minutesAgo: number }[] }
  | { type: "vehicles"; items: { plate: string; status: string; slot: string | null; enteredAt: string | null; exitedAt: string | null }[] }
  | { type: "activity"; items: { plate: string; action: "entered" | "left"; slot: string | null; at: string }[] };

export type ToolStatus = "running" | "done" | "denied" | "failed";

export type CopilotEvent =
  | { type: "meta"; mode: "live" | "offline"; reason?: string }
  | { type: "tool"; id: string; name: string; label: string; status: ToolStatus }
  | { type: "block"; block: CopilotBlock }
  | { type: "text"; delta: string }
  | { type: "done" }
  | { type: "error"; message: string };

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface EventBriefing {
  headline: string;
  points: string[];
  source: "AI" | "CACHE" | "FALLBACK";
  generatedAt: string;
}
