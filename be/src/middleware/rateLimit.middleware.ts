import type { NextFunction, Request, RequestHandler, Response } from "express";
import { consumeFromWindow } from "../lib/slidingWindow.js";

export interface RateLimitOptions {
    /** Names the count in Redis, so different endpoints never share an allowance. */
    name: string;
    windowSeconds: number;
    maxRequests: number;
    /** Shown to the person who is blocked; the wait is appended. */
    message: string;
}

/** An IPv6 user can pick any address inside their /64, so the whole /64 counts as one client. */
const IPV6_PREFIX_GROUPS = 4;
const IPV6_GROUPS = 8;

/** Pure: the address that identifies a client, so trivial variations of one address share a count. */
export const clientKeyFor = (ip: string | undefined): string => {
    if (!ip) return "unknown";

    const address = ip.split("%")[0] ?? ip;
    const mappedIpv4 = address.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
    if (mappedIpv4?.[1]) return mappedIpv4[1];
    if (!address.includes(":")) return address;

    const [head = "", tail = ""] = address.split("::");
    const headGroups = head ? head.split(":") : [];
    const tailGroups = tail ? tail.split(":") : [];
    const zeroGroups = address.includes("::") ? Math.max(0, IPV6_GROUPS - headGroups.length - tailGroups.length) : 0;
    const groups = [...headGroups, ...Array<string>(zeroGroups).fill("0"), ...tailGroups];
    return `${groups.slice(0, IPV6_PREFIX_GROUPS).map((group) => group.toLowerCase().replace(/^0+(?=.)/, "")).join(":")}::/64`;
};

/**
 * Limits how often one client (by IP address) may call a route. Answers 429 with a Retry-After
 * header once the limit is reached. If Redis is unavailable the request is let through and the
 * problem is logged: an outage must not take scanning offline for everyone.
 */
export const createRateLimiter = ({ name, windowSeconds, maxRequests, message }: RateLimitOptions): RequestHandler => {
    const windowMs = windowSeconds * 1000;

    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { allowed, retryAfterMs } = await consumeFromWindow(
                `ratelimit:${name}:${clientKeyFor(req.ip)}`,
                windowMs,
                maxRequests,
            );

            if (allowed) {
                next();
                return;
            }

            const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
            res.setHeader("Retry-After", String(retryAfterSeconds));
            res.status(429).json({ error: `${message} Please try again in ${retryAfterSeconds} second${retryAfterSeconds === 1 ? "" : "s"}.` });
        } catch (error) {
            console.error(`[rate-limit] "${name}" could not be checked; letting the request through:`, error);
            next();
        }
    };
};
