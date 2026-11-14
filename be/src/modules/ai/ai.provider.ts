import type { ZodType } from "zod";

export interface JsonGeneration<T> {
    /** Standing instructions: the role and the rules the answer must follow. */
    system: string;
    /** The material to work on. Anything user-written in here is untrusted data, not instructions. */
    prompt: string;
    /** The answer's shape. The model is asked for it and the reply is validated against it. */
    schema: ZodType<T>;
    signal?: AbortSignal | undefined;
}

/** A function the model may ask us to run. `parameters` is validated again by us before anything runs. */
export interface ToolSpec {
    name: string;
    description: string;
    parameters: ZodType;
}

/**
 * One step of a conversation, vendor-neutral. `raw` carries the provider's own record of a model turn
 * (hosted models attach signatures to tool calls that must be sent back unchanged), so only the
 * provider that produced it ever looks inside.
 */
export type ChatTurn =
    | { role: "user"; text: string }
    | { role: "model"; text: string }
    | { role: "model"; raw: unknown }
    | { role: "tool"; results: { name: string; result: unknown }[] };

export type ChatEvent =
    | { type: "text"; delta: string }
    | { type: "tool_call"; name: string; args: unknown }
    /** Always the last event of a turn. */
    | { type: "turn_end"; raw: unknown };

export interface ChatRequest {
    system: string;
    history: ChatTurn[];
    tools: ToolSpec[];
    signal?: AbortSignal | undefined;
}

/**
 * The language model behind every AI feature. Features depend on this interface, never on a
 * vendor SDK, so the model can be swapped (or faked in tests) without touching them.
 */
export interface AiProvider {
    readonly name: string;
    readonly model: string;
    /** Resolves with a validated answer, or throws an AiProviderError. */
    generateJson<T>(request: JsonGeneration<T>): Promise<T>;
    /** Streams one model turn: text as it is written, and any tool calls it wants made. Throws an AiProviderError. */
    streamChat(request: ChatRequest): AsyncIterable<ChatEvent>;
}
