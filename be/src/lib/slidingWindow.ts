import { redisClient } from "../utils/redis.util.js";

/**
 * Sliding-window counter shared by everything that limits how often something may happen
 * (HTTP rate limits, the AI call budget). Evaluated atomically in Redis so concurrent callers
 * cannot slip past the limit. Only allowed hits are recorded: hammering a blocked key does not
 * extend the block. Returns { 1, 0 } when allowed, or { 0, milliseconds until the oldest hit expires }.
 */
const SLIDING_WINDOW_SCRIPT = `
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, now - window)
if redis.call('ZCARD', KEYS[1]) >= limit then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return { 0, tonumber(oldest[2]) + window - now }
end
redis.call('ZADD', KEYS[1], now, ARGV[4])
redis.call('PEXPIRE', KEYS[1], window)
return { 1, 0 }
`;

export interface WindowDecision {
    allowed: boolean;
    /** When not allowed: how long until a hit expires and one more is allowed. */
    retryAfterMs: number;
}

/** Records one hit on `key` if fewer than `maxHits` happened in the last `windowMs`. Throws if Redis is unreachable. */
export const consumeFromWindow = async (key: string, windowMs: number, maxHits: number): Promise<WindowDecision> => {
    if (!redisClient.isOpen) throw new Error("Redis is not connected");

    const now = Date.now();
    const [allowed, retryAfterMs] = (await redisClient.eval(SLIDING_WINDOW_SCRIPT, {
        keys: [key],
        arguments: [String(now), String(windowMs), String(maxHits), `${now}-${Math.random().toString(36).slice(2)}`],
    })) as [number, number];

    return { allowed: allowed === 1, retryAfterMs };
};
