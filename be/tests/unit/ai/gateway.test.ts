import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import type { AiConfig } from "../../../src/modules/ai/ai.config.js";
import { AiProviderError } from "../../../src/modules/ai/ai.errors.js";
import { AiGateway, type AiCache, type AiGatewayDeps, type AiRun } from "../../../src/modules/ai/ai.gateway.js";
import type { AiProvider } from "../../../src/modules/ai/ai.provider.js";

const CONFIG: AiConfig = { enabled: true, apiKey: "key", model: "test-model", maxCallsPerMinute: 5, timeoutMs: 40, thinkingBudget: undefined };
const PROVIDER: AiProvider = {
    name: "fake",
    model: "test-model",
    generateJson: async () => {
        throw new Error("the gateway never calls the provider itself; features do");
    },
};
const SILENT = { warn: () => undefined, error: () => undefined };

const memoryCache = (initial: Record<string, string> = {}): AiCache & { entries: Map<string, string> } => {
    const entries = new Map(Object.entries(initial));
    return {
        entries,
        get: async (key) => entries.get(key) ?? null,
        set: async (key, value) => {
            entries.set(key, value);
        },
    };
};

interface Harness {
    gateway: AiGateway;
    clock: { now: number };
    cache: ReturnType<typeof memoryCache>;
}

const harness = (overrides: Partial<AiGatewayDeps> = {}): Harness => {
    const clock = { now: 1_000_000 };
    const cache = memoryCache();
    const gateway = new AiGateway({
        config: CONFIG,
        provider: PROVIDER,
        budget: async () => ({ allowed: true, retryAfterMs: 0 }),
        cache,
        now: () => clock.now,
        log: SILENT,
        ...overrides,
    });
    return { gateway, clock, cache };
};

const answer = (text: string): AiRun<string> => ({ feature: "test", attempt: async () => text, fallback: () => "offline" });
const failing = (error: unknown): AiRun<string> => ({
    feature: "test",
    attempt: async () => {
        throw error;
    },
    fallback: () => "offline",
});

describe("AiGateway", () => {
    it("uses the offline answer when the features are switched off", async () => {
        let asked = false;
        const { gateway } = harness({ config: { ...CONFIG, enabled: false } });
        const result = await gateway.run({ ...answer("model"), attempt: async () => ((asked = true), "model") });
        assert.deepEqual(result, { value: "offline", source: "FALLBACK", reason: "disabled" });
        assert.equal(asked, false);
        assert.equal(gateway.status().mode, "offline");
    });

    it("uses the offline answer when there is no API key", async () => {
        const { gateway } = harness({ provider: null });
        const result = await gateway.run(answer("model"));
        assert.deepEqual(result, { value: "offline", source: "FALLBACK", reason: "not_configured" });
        assert.equal(gateway.status().configured, false);
    });

    it("returns the model's answer with how long it took", async () => {
        const { gateway, clock } = harness();
        const result = await gateway.run({
            ...answer("model"),
            attempt: async () => {
                clock.now += 120;
                return "model";
            },
        });
        assert.deepEqual(result, { value: "model", source: "AI", latencyMs: 120 });
        assert.equal(gateway.status().stats.lastLatencyMs, 120);
    });

    it("answers a repeated question from the cache without spending a model call", async () => {
        const { gateway, cache } = harness();
        let calls = 0;
        const run: AiRun<string> = {
            feature: "test",
            cache: { key: "q", ttlSeconds: 60, schema: z.string() },
            attempt: async () => ((calls += 1), "model"),
            fallback: () => "offline",
        };
        assert.equal((await gateway.run(run)).source, "AI");
        assert.equal(cache.entries.get("q"), '"model"');
        assert.deepEqual(await gateway.run(run), { value: "model", source: "CACHE" });
        assert.equal(calls, 1);
        assert.equal(gateway.status().stats.cacheHits, 1);
    });

    it("ignores a cached value that no longer matches the expected shape", async () => {
        const cache = memoryCache({ q: '{"unexpected":true}' });
        const { gateway } = harness({ cache });
        const result = await gateway.run({ ...answer("model"), cache: { key: "q", ttlSeconds: 60, schema: z.string() } });
        assert.equal(result.source, "AI");
    });

    it("falls back without calling the model once the per-minute budget is used up", async () => {
        let asked = false;
        const { gateway } = harness({ budget: async () => ({ allowed: false, retryAfterMs: 5000 }) });
        const result = await gateway.run({ ...answer("model"), attempt: async () => ((asked = true), "model") });
        assert.deepEqual(result, { value: "offline", source: "FALLBACK", reason: "budget" });
        assert.equal(asked, false);
    });

    it("still calls the model when the budget cannot be checked", async () => {
        const { gateway } = harness({
            budget: async () => {
                throw new Error("Redis is down");
            },
        });
        assert.equal((await gateway.run(answer("model"))).source, "AI");
    });

    it("pauses all model calls after a rate limit, then resumes when the stated wait is over", async () => {
        const { gateway, clock } = harness();
        const limited = await gateway.run(failing(new AiProviderError("rate_limited", "429", { retryAfterMs: 5000 })));
        assert.deepEqual(limited, { value: "offline", source: "FALLBACK", reason: "rate_limited" });

        let asked = false;
        const paused = await gateway.run({ ...answer("model"), attempt: async () => ((asked = true), "model") });
        assert.equal(paused.reason, "cooldown");
        assert.equal(asked, false);
        assert.equal(gateway.status().mode, "offline");
        assert.equal(gateway.status().cooldownSecondsLeft, 5);

        clock.now += 5001;
        assert.equal((await gateway.run(answer("model"))).source, "AI");
        assert.equal(gateway.status().mode, "live");
    });

    it("gives up on a model that does not answer in time and cancels the request", async () => {
        const { gateway } = harness();
        let seen: AbortSignal | undefined;
        const result = await gateway.run({
            feature: "test",
            attempt: (signal) => {
                seen = signal;
                return new Promise<string>(() => undefined);
            },
            fallback: () => "offline",
        });
        assert.deepEqual(result, { value: "offline", source: "FALLBACK", reason: "timeout" });
        assert.equal(seen?.aborted, true);
    });

    it("falls back on an answer the provider rejected as malformed", async () => {
        const { gateway } = harness();
        const result = await gateway.run(failing(new AiProviderError("invalid_output", "not JSON")));
        assert.equal(result.reason, "invalid_output");
        assert.equal(gateway.status().stats.lastFailure, "invalid_output");
    });

    it("treats an unexpected error as the model being unavailable", async () => {
        const { gateway } = harness();
        assert.equal((await gateway.run(failing(new Error("boom")))).reason, "unavailable");
    });

    it("stops asking after three failures in a row, then tries again after a short pause", async () => {
        const { gateway, clock } = harness();
        for (let attempt = 0; attempt < 3; attempt += 1) await gateway.run(failing(new Error("down")));

        assert.equal((await gateway.run(answer("model"))).reason, "cooldown");
        clock.now += 30_001;
        assert.equal((await gateway.run(answer("model"))).source, "AI");
    });

    it("does not pause when failures are interrupted by a success", async () => {
        const { gateway } = harness();
        await gateway.run(failing(new Error("down")));
        await gateway.run(failing(new Error("down")));
        await gateway.run(answer("model"));
        await gateway.run(failing(new Error("down")));
        await gateway.run(failing(new Error("down")));
        assert.equal((await gateway.run(answer("model"))).source, "AI");
    });

    it("supports an offline answer that is computed asynchronously", async () => {
        const { gateway } = harness({ provider: null });
        const result = await gateway.run({ ...answer("model"), fallback: async () => "computed offline" });
        assert.equal(result.value, "computed offline");
    });

    it("counts what happened", async () => {
        const { gateway } = harness();
        await gateway.run(answer("model"));
        await gateway.run(failing(new Error("down")));
        const { stats } = gateway.status();
        assert.equal(stats.calls, 2);
        assert.equal(stats.successes, 1);
        assert.equal(stats.fallbacks, 1);
    });
});
