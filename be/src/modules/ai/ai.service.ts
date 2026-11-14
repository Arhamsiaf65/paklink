import { z } from "zod";
import { consumeFromWindow } from "../../lib/slidingWindow.js";
import { redisClient } from "../../utils/redis.util.js";
import { parseAiConfig } from "./ai.config.js";
import { AiGateway, type AiCache, type AiResult } from "./ai.gateway.js";
import { GeminiProvider } from "./gemini.provider.js";

const CALL_BUDGET_KEY = "ai:calls";

const redisCache: AiCache = {
    async get(key) {
        return redisClient.isOpen ? redisClient.get(`ai:cache:${key}`) : null;
    },
    async set(key, value, ttlSeconds) {
        if (redisClient.isOpen) await redisClient.set(`ai:cache:${key}`, value, { expiration: { type: "EX", value: ttlSeconds } });
    },
};

const config = parseAiConfig(process.env);
const provider = config.enabled && config.apiKey ? new GeminiProvider(config.apiKey, config.model, config.thinkingBudget) : null;

/** The one gateway every AI feature goes through. */
export const aiGateway = new AiGateway({
    config,
    provider,
    budget: (windowMs, maxCalls) => consumeFromWindow(CALL_BUDGET_KEY, windowMs, maxCalls),
    cache: redisCache,
});

export interface AiProbe {
    source: AiResult<unknown>["source"];
    reason: AiResult<unknown>["reason"] | null;
    latencyMs: number | null;
}

/** Asks the model a trivial question to prove the key, the model name and the network all work. */
export const probeAi = async (): Promise<AiProbe> => {
    const result = await aiGateway.run({
        feature: "probe",
        attempt: (signal) =>
            (provider ?? failNoProvider()).generateJson({
                system: "You are a health check. Reply with JSON only.",
                prompt: 'Return {"ok": true}.',
                schema: z.object({ ok: z.boolean() }),
                signal,
            }),
        fallback: () => ({ ok: false }),
    });
    return { source: result.source, reason: result.reason ?? null, latencyMs: result.latencyMs ?? null };
};

const failNoProvider = (): never => {
    throw new Error("No AI provider is configured");
};

/** The model behind the Copilot's streamed answers; null when no key is configured. */
export const aiProvider = provider;
