import { z } from "zod";

/** An environment variable that is present but empty (`AI_MODEL=`) means "not set", never "zero" or "". */
const blankIsUnset = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);

const envSchema = z.object({
    GEMINI_API_KEY: z.preprocess(blankIsUnset, z.string().trim().optional()),
    /** Measured 2026-11-14 with ai-spike.ts: the 2.5 models are closed to new keys, this one supports every feature we use. */
    AI_MODEL: z.preprocess(blankIsUnset, z.string().trim().default("gemini-3.1-flash-lite")),
    AI_FEATURES_ENABLED: z.preprocess(blankIsUnset, z.enum(["true", "false"]).default("true")),
    /** Calls to the model per minute across the whole backend; protects the free-tier quota. */
    AI_MAX_CALLS_PER_MINUTE: z.preprocess(blankIsUnset, z.coerce.number().int().min(1).max(600).default(8)),
    AI_REQUEST_TIMEOUT_MS: z.preprocess(blankIsUnset, z.coerce.number().int().min(1000).max(60_000).default(8_000)),
    /** 0 turns the model's hidden reasoning off for speed; unset leaves the model's default. */
    AI_THINKING_BUDGET: z.preprocess(blankIsUnset, z.coerce.number().int().min(0).optional()),
});

export interface AiConfig {
    /** Master switch (AI_FEATURES_ENABLED). When off, every feature runs its offline fallback. */
    enabled: boolean;
    apiKey: string | undefined;
    model: string;
    maxCallsPerMinute: number;
    timeoutMs: number;
    thinkingBudget: number | undefined;
}

/** Reads the AI settings, failing fast with a readable message when one is malformed. */
export const parseAiConfig = (env: NodeJS.ProcessEnv): AiConfig => {
    const parsed = envSchema.safeParse(env);
    if (!parsed.success) {
        const problems = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
        throw new Error(`Invalid AI settings in the environment: ${problems}`);
    }

    const values = parsed.data;
    return {
        enabled: values.AI_FEATURES_ENABLED === "true",
        apiKey: values.GEMINI_API_KEY,
        model: values.AI_MODEL,
        maxCallsPerMinute: values.AI_MAX_CALLS_PER_MINUTE,
        timeoutMs: values.AI_REQUEST_TIMEOUT_MS,
        thinkingBudget: values.AI_THINKING_BUDGET,
    };
};
