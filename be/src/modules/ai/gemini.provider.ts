import { ApiError, GoogleGenAI, type Content, type Part } from "@google/genai";
import { z, type ZodType } from "zod";
import { AiProviderError } from "./ai.errors.js";
import type { AiProvider, ChatEvent, ChatRequest, ChatTurn, JsonGeneration } from "./ai.provider.js";

/** The JSON Schema Gemini is asked to follow, derived from the same zod schema the reply is validated with. */
export const toResponseJsonSchema = (schema: ZodType): Record<string, unknown> => {
    const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
    // The API takes the schema body only, not the dialect marker.
    delete jsonSchema["$schema"];
    return jsonSchema;
};

/** Gemini states the wait in its 429 body, e.g. `"retryDelay": "33s"`. */
const RETRY_DELAY_PATTERN = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/;

const retryDelayMs = (message: string): number | undefined => {
    const seconds = RETRY_DELAY_PATTERN.exec(message)?.[1];
    return seconds === undefined ? undefined : Math.ceil(Number(seconds) * 1000);
};

const isAbort = (error: unknown): boolean => error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");

/** Turns whatever the SDK threw into the one error type the rest of the AI code understands. */
export const toProviderError = (error: unknown): AiProviderError => {
    if (error instanceof AiProviderError) return error;
    if (isAbort(error)) return new AiProviderError("timeout", "The model did not answer in time", { cause: error });

    if (error instanceof ApiError) {
        if (error.status === 429) {
            return new AiProviderError("rate_limited", "The model's request limit was reached", { cause: error, ...optionalRetry(retryDelayMs(error.message)) });
        }
        // A bad key (400/403) or unknown model (404) will not fix itself, but looks like any other outage to callers.
        return new AiProviderError("unavailable", `The model API answered ${error.status}`, { cause: error });
    }
    return new AiProviderError("unavailable", "The model could not be reached", { cause: error });
};

const optionalRetry = (retryAfterMs: number | undefined) => (retryAfterMs === undefined ? {} : { retryAfterMs });

/** Gemini's own shape for the conversation so far; a stored model turn is sent back exactly as it was received. */
const toContents = (history: ChatTurn[]): Content[] =>
    history.map((turn): Content => {
        if (turn.role === "user") return { role: "user", parts: [{ text: turn.text }] };
        if (turn.role === "tool") {
            return { role: "user", parts: turn.results.map(({ name, result }) => ({ functionResponse: { name, response: { output: result } } })) };
        }
        return "raw" in turn ? (turn.raw as Content) : { role: "model", parts: [{ text: turn.text }] };
    });

export class GeminiProvider implements AiProvider {
    readonly name = "gemini";
    private readonly client: GoogleGenAI;

    constructor(
        apiKey: string,
        readonly model: string,
        private readonly thinkingBudget: number | undefined,
    ) {
        this.client = new GoogleGenAI({ apiKey });
    }

    async generateJson<T>({ system, prompt, schema, signal }: JsonGeneration<T>): Promise<T> {
        let text: string | undefined;
        try {
            const response = await this.client.models.generateContent({
                model: this.model,
                contents: prompt,
                config: {
                    systemInstruction: system,
                    responseMimeType: "application/json",
                    responseJsonSchema: toResponseJsonSchema(schema),
                    temperature: 0.2,
                    ...(signal ? { abortSignal: signal } : {}),
                    ...(this.thinkingBudget === undefined ? {} : { thinkingConfig: { thinkingBudget: this.thinkingBudget } }),
                },
            });
            text = response.text;
        } catch (error) {
            throw toProviderError(error);
        }

        if (!text) throw new AiProviderError("invalid_output", "The model returned no text");

        let data: unknown;
        try {
            data = JSON.parse(text);
        } catch (error) {
            throw new AiProviderError("invalid_output", "The model's answer was not valid JSON", { cause: error });
        }

        const parsed = schema.safeParse(data);
        if (!parsed.success) {
            throw new AiProviderError("invalid_output", `The model's answer did not match the expected shape: ${parsed.error.issues[0]?.message ?? "unknown"}`);
        }
        return parsed.data;
    }

    async *streamChat({ system, history, tools, signal }: ChatRequest): AsyncGenerator<ChatEvent> {
        const parts: Part[] = [];
        try {
            const stream = await this.client.models.generateContentStream({
                model: this.model,
                contents: toContents(history),
                config: {
                    systemInstruction: system,
                    temperature: 0.2,
                    tools: [{ functionDeclarations: tools.map((tool) => ({ name: tool.name, description: tool.description, parametersJsonSchema: toResponseJsonSchema(tool.parameters) })) }],
                    ...(signal ? { abortSignal: signal } : {}),
                    ...(this.thinkingBudget === undefined ? {} : { thinkingConfig: { thinkingBudget: this.thinkingBudget } }),
                },
            });

            for await (const chunk of stream) {
                for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
                    parts.push(part);
                    // Hidden reasoning ("thought" parts) is never shown to the organiser.
                    if (part.text && !part.thought) yield { type: "text", delta: part.text };
                    if (part.functionCall?.name) yield { type: "tool_call", name: part.functionCall.name, args: part.functionCall.args ?? {} };
                }
            }
        } catch (error) {
            throw toProviderError(error);
        }
        yield { type: "turn_end", raw: { role: "model", parts } satisfies Content };
    }
}
