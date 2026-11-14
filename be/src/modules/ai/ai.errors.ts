/**
 * Why a call to the language model did not produce a usable answer. The gateway reacts to the
 * kind: a rate limit pauses all calls for a while, the rest count towards a short cool-down.
 */
export type AiFailureKind = "rate_limited" | "timeout" | "invalid_output" | "unavailable";

export class AiProviderError extends Error {
    readonly kind: AiFailureKind;
    /** How long the provider asked us to wait, when it said (rate limits). */
    readonly retryAfterMs: number | undefined;

    constructor(kind: AiFailureKind, message: string, options: { cause?: unknown; retryAfterMs?: number } = {}) {
        super(message, { cause: options.cause });
        this.name = "AiProviderError";
        this.kind = kind;
        this.retryAfterMs = options.retryAfterMs;
    }
}
