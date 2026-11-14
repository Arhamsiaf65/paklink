import type { ZodType } from "zod";
import type { WindowDecision } from "../../lib/slidingWindow.js";
import type { AiConfig } from "./ai.config.js";
import { AiProviderError, type AiFailureKind } from "./ai.errors.js";
import type { AiProvider } from "./ai.provider.js";

/** Why an answer came from the offline fallback instead of the model. */
export type FallbackReason = "disabled" | "not_configured" | "cooldown" | "budget" | AiFailureKind;

/**
 * - `AI`: the model answered just now
 * - `CACHE`: a recent model answer for the same question
 * - `FALLBACK`: the model was unavailable; the feature's offline logic answered instead
 */
export type AiSource = "AI" | "CACHE" | "FALLBACK";

export interface AiResult<T> {
    value: T;
    source: AiSource;
    /** Set when `source` is FALLBACK. */
    reason?: FallbackReason;
    /** Set when `source` is AI: how long the model took. */
    latencyMs?: number;
}

export interface AiCache {
    get(key: string): Promise<string | null>;
    set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

/** Takes one call from the shared per-minute allowance. */
export type CallBudget = (windowMs: number, maxCalls: number) => Promise<WindowDecision>;

export interface AiRun<T> {
    /** Names the feature in logs and statistics, e.g. "triage". */
    feature: string;
    /** Answers repeated identical questions without spending a model call. */
    cache?: { key: string; ttlSeconds: number; schema: ZodType<T> };
    /** Asks the model. Must honour `signal`; the gateway also enforces the timeout itself. */
    attempt: (signal: AbortSignal) => Promise<T>;
    /** Offline answer used whenever the model cannot be used. Must never throw for ordinary input. */
    fallback: () => T | Promise<T>;
}

/** Permission to make one streaming model call; report how it went so the gateway's pauses and statistics stay right. */
export interface ModelPermit {
    succeed(): void;
    fail(error: unknown): void;
}

export interface AiGatewayDeps {
    config: AiConfig;
    /** Null when no API key is configured. */
    provider: AiProvider | null;
    budget: CallBudget;
    cache: AiCache;
    now?: () => number;
    log?: Pick<Console, "warn" | "error">;
}

export interface AiStatus {
    enabled: boolean;
    configured: boolean;
    provider: string | null;
    model: string;
    /** `live` when the next call would go to the model, `offline` when features run their fallback. */
    mode: "live" | "offline";
    offlineReason: "disabled" | "not_configured" | "cooldown" | null;
    cooldownSecondsLeft: number;
    maxCallsPerMinute: number;
    stats: {
        calls: number;
        successes: number;
        cacheHits: number;
        fallbacks: number;
        lastLatencyMs: number | null;
        lastFailure: AiFailureKind | null;
    };
}

const BUDGET_WINDOW_MS = 60_000;
/** Without a stated wait, a rate limit pauses model calls for this long. */
const DEFAULT_RATE_LIMIT_PAUSE_MS = 60_000;
const MAX_PAUSE_MS = 5 * 60_000;
/** This many failures in a row means the model is down; stop asking for a short while. */
const FAILURES_BEFORE_PAUSE = 3;
const FAILURE_PAUSE_MS = 30_000;

/**
 * Sits between every AI feature and the model. It decides whether the model may be asked at all
 * (switch, key, pause after trouble, call budget), enforces the timeout, remembers recent answers,
 * and otherwise hands back the feature's offline answer, so an outage, a quota error or a missing
 * key is a quieter experience, never a broken screen.
 */
export class AiGateway {
    private readonly now: () => number;
    private readonly log: Pick<Console, "warn" | "error">;
    private pausedUntil = 0;
    private consecutiveFailures = 0;
    private readonly stats = { calls: 0, successes: 0, cacheHits: 0, fallbacks: 0 };
    private lastLatencyMs: number | null = null;
    private lastFailure: AiFailureKind | null = null;

    constructor(private readonly deps: AiGatewayDeps) {
        this.now = deps.now ?? Date.now;
        this.log = deps.log ?? console;
    }

    status(): AiStatus {
        const { config, provider } = this.deps;
        const offlineReason = this.offlineReason();
        return {
            enabled: config.enabled,
            configured: provider !== null,
            provider: provider?.name ?? null,
            model: config.model,
            mode: offlineReason === null ? "live" : "offline",
            offlineReason,
            cooldownSecondsLeft: Math.max(0, Math.ceil((this.pausedUntil - this.now()) / 1000)),
            maxCallsPerMinute: config.maxCallsPerMinute,
            stats: { ...this.stats, lastLatencyMs: this.lastLatencyMs, lastFailure: this.lastFailure },
        };
    }

    async run<T>(run: AiRun<T>): Promise<AiResult<T>> {
        const unavailable = this.offlineReason();
        if (unavailable !== null) return this.useFallback(run, unavailable);

        const cached = run.cache ? await this.readCache(run.cache) : undefined;
        if (cached !== undefined) {
            this.stats.cacheHits += 1;
            return { value: cached, source: "CACHE" };
        }

        if (!(await this.withinBudget())) return this.useFallback(run, "budget");

        this.stats.calls += 1;
        const started = this.now();
        try {
            const value = await this.withTimeout(run.attempt);
            const latencyMs = this.now() - started;
            this.recordSuccess(latencyMs);
            if (run.cache) await this.writeCache(run.cache, value);
            return { value, source: "AI", latencyMs };
        } catch (error) {
            const failure = toFailure(error);
            this.recordFailure(run.feature, failure, error);
            return this.useFallback(run, failure.kind);
        }
    }

    /**
     * For calls the gateway cannot wrap in `run` (streams): asks whether the model may be used now and, if
     * so, takes one call from the budget. Returns why not otherwise, so the caller can use its offline answer.
     */
    async acquire(feature: string): Promise<{ permit: ModelPermit } | { reason: FallbackReason }> {
        const unavailable = this.offlineReason();
        if (unavailable !== null) return { reason: unavailable };
        if (!(await this.withinBudget())) return { reason: "budget" };

        this.stats.calls += 1;
        const started = this.now();
        return {
            permit: {
                succeed: () => this.recordSuccess(this.now() - started),
                fail: (error) => this.recordFailure(feature, toFailure(error), error),
            },
        };
    }

    /** Counts an answer given by the offline logic instead of the model. */
    noteFallback(): void {
        this.stats.fallbacks += 1;
    }

    private offlineReason(): "disabled" | "not_configured" | "cooldown" | null {
        if (!this.deps.config.enabled) return "disabled";
        if (this.deps.provider === null) return "not_configured";
        return this.now() < this.pausedUntil ? "cooldown" : null;
    }

    private async useFallback<T>(run: AiRun<T>, reason: FallbackReason): Promise<AiResult<T>> {
        this.stats.fallbacks += 1;
        return { value: await run.fallback(), source: "FALLBACK", reason };
    }

    private async withinBudget(): Promise<boolean> {
        try {
            const decision = await this.deps.budget(BUDGET_WINDOW_MS, this.deps.config.maxCallsPerMinute);
            return decision.allowed;
        } catch (error) {
            // The budget is a courtesy to the free-tier quota; losing Redis must not switch the features off.
            this.log.warn("[ai] Could not check the call budget; allowing the call:", error);
            return true;
        }
    }

    /** Runs the model call, giving up (and cancelling it) after the configured time. */
    private async withTimeout<T>(attempt: (signal: AbortSignal) => Promise<T>): Promise<T> {
        const controller = new AbortController();
        let timer: NodeJS.Timeout | undefined;
        const expired = new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
                controller.abort();
                reject(new AiProviderError("timeout", `The model did not answer within ${this.deps.config.timeoutMs} ms`));
            }, this.deps.config.timeoutMs);
        });

        try {
            return await Promise.race([attempt(controller.signal), expired]);
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    private recordSuccess(latencyMs: number) {
        this.stats.successes += 1;
        this.consecutiveFailures = 0;
        this.lastLatencyMs = latencyMs;
    }

    private recordFailure(feature: string, failure: { kind: AiFailureKind; retryAfterMs: number | undefined }, error: unknown) {
        this.lastFailure = failure.kind;
        this.log.warn(`[ai] ${feature} fell back (${failure.kind}):`, error instanceof Error ? error.message : error);

        if (failure.kind === "rate_limited") {
            this.pauseFor(failure.retryAfterMs ?? DEFAULT_RATE_LIMIT_PAUSE_MS);
            return;
        }
        this.consecutiveFailures += 1;
        if (this.consecutiveFailures >= FAILURES_BEFORE_PAUSE) {
            this.consecutiveFailures = 0;
            this.pauseFor(FAILURE_PAUSE_MS);
        }
    }

    private pauseFor(durationMs: number) {
        this.pausedUntil = this.now() + Math.min(durationMs, MAX_PAUSE_MS);
    }

    private async readCache<T>(cache: NonNullable<AiRun<T>["cache"]>): Promise<T | undefined> {
        try {
            const stored = await this.deps.cache.get(cache.key);
            if (stored === null) return undefined;
            const parsed = cache.schema.safeParse(JSON.parse(stored));
            return parsed.success ? parsed.data : undefined;
        } catch (error) {
            this.log.warn("[ai] Could not read the answer cache:", error);
            return undefined;
        }
    }

    private async writeCache<T>(cache: NonNullable<AiRun<T>["cache"]>, value: T): Promise<void> {
        try {
            await this.deps.cache.set(cache.key, JSON.stringify(value), cache.ttlSeconds);
        } catch (error) {
            this.log.warn("[ai] Could not store the answer in the cache:", error);
        }
    }
}

const toFailure = (error: unknown): { kind: AiFailureKind; retryAfterMs: number | undefined } =>
    error instanceof AiProviderError ? { kind: error.kind, retryAfterMs: error.retryAfterMs } : { kind: "unavailable", retryAfterMs: undefined };
