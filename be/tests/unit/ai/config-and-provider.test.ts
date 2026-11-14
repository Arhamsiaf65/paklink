import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "@google/genai";
import { z } from "zod";
import { parseAiConfig } from "../../../src/modules/ai/ai.config.js";
import { AiProviderError } from "../../../src/modules/ai/ai.errors.js";
import { toProviderError, toResponseJsonSchema } from "../../../src/modules/ai/gemini.provider.js";

describe("parseAiConfig", () => {
    it("uses safe defaults when nothing is set", () => {
        assert.deepEqual(parseAiConfig({}), {
            enabled: true,
            apiKey: undefined,
            model: "gemini-3.1-flash-lite",
            maxCallsPerMinute: 8,
            timeoutMs: 8000,
            thinkingBudget: undefined,
        });
    });

    it("treats blank values as unset, never as zero", () => {
        const config = parseAiConfig({ GEMINI_API_KEY: " ", AI_MODEL: "", AI_THINKING_BUDGET: "", AI_MAX_CALLS_PER_MINUTE: "" });
        assert.equal(config.apiKey, undefined);
        assert.equal(config.model, "gemini-3.1-flash-lite");
        assert.equal(config.thinkingBudget, undefined);
        assert.equal(config.maxCallsPerMinute, 8);
    });

    it("reads explicit values, including a thinking budget of zero", () => {
        const config = parseAiConfig({
            GEMINI_API_KEY: "key",
            AI_MODEL: "some-model",
            AI_FEATURES_ENABLED: "false",
            AI_MAX_CALLS_PER_MINUTE: "12",
            AI_REQUEST_TIMEOUT_MS: "5000",
            AI_THINKING_BUDGET: "0",
        });
        assert.deepEqual(config, { enabled: false, apiKey: "key", model: "some-model", maxCallsPerMinute: 12, timeoutMs: 5000, thinkingBudget: 0 });
    });

    it("fails fast with a readable message on a malformed value", () => {
        assert.throws(() => parseAiConfig({ AI_MAX_CALLS_PER_MINUTE: "lots" }), /Invalid AI settings.*AI_MAX_CALLS_PER_MINUTE/);
        assert.throws(() => parseAiConfig({ AI_FEATURES_ENABLED: "yes" }), /AI_FEATURES_ENABLED/);
    });
});

describe("toResponseJsonSchema", () => {
    const schema = z.object({ category: z.enum(["BLOCKING", "LIGHTS"]), severity: z.number().int(), note: z.string().optional() });

    it("describes the shape without the dialect marker the API rejects", () => {
        const jsonSchema = toResponseJsonSchema(schema);
        assert.equal("$schema" in jsonSchema, false);
        assert.equal(jsonSchema["type"], "object");
        assert.deepEqual([...(jsonSchema["required"] as string[])].sort(), ["category", "severity"]);
        assert.deepEqual((jsonSchema["properties"] as Record<string, { enum?: string[] }>)["category"]?.enum, ["BLOCKING", "LIGHTS"]);
    });
});

describe("toProviderError", () => {
    it("reads the wait Gemini asks for from a 429", () => {
        const error = toProviderError(new ApiError({ status: 429, message: '{"error":{"details":[{"retryDelay": "33s"}]}}' }));
        assert.equal(error.kind, "rate_limited");
        assert.equal(error.retryAfterMs, 33_000);
    });

    it("treats a 429 without a stated wait as rate limited with no hint", () => {
        const error = toProviderError(new ApiError({ status: 429, message: "quota" }));
        assert.equal(error.kind, "rate_limited");
        assert.equal(error.retryAfterMs, undefined);
    });

    it("treats other API errors, aborts and unknown errors as what they are", () => {
        assert.equal(toProviderError(new ApiError({ status: 500, message: "boom" })).kind, "unavailable");
        assert.equal(toProviderError(new ApiError({ status: 403, message: "bad key" })).kind, "unavailable");
        assert.equal(toProviderError(Object.assign(new Error("aborted"), { name: "AbortError" })).kind, "timeout");
        assert.equal(toProviderError(Object.assign(new Error("timed out"), { name: "TimeoutError" })).kind, "timeout");
        assert.equal(toProviderError(new Error("ECONNRESET")).kind, "unavailable");
    });

    it("passes our own errors through untouched", () => {
        const original = new AiProviderError("invalid_output", "bad json");
        assert.equal(toProviderError(original), original);
    });
});
