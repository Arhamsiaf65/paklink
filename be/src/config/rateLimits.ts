/**
 * Limits on what an anonymous person who scanned a sticker may do from one IP address.
 * One legitimate scan is one lookup followed by one action (open a chat or send an alert),
 * so each kind of request has its own count: a normal scan never uses up another's allowance.
 */
const SCAN_WINDOW_SECONDS = 60;
const DEFAULT_SCANS_PER_WINDOW = 3;

/** Reads a positive whole number from the environment, falling back (with a warning) on anything else. */
const positiveIntFromEnv = (name: string, fallback: number): number => {
    const raw = process.env[name]?.trim();
    if (!raw) return fallback;

    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1) {
        console.warn(`${name}="${raw}" is not a positive whole number; using ${fallback}.`);
        return fallback;
    }
    return value;
};

export const scanRateLimit = {
    windowSeconds: SCAN_WINDOW_SECONDS,
    /** Raise it (SCAN_RATE_LIMIT_PER_MINUTE) for QA from a shared office IP or automated test runs. */
    maxRequests: positiveIntFromEnv("SCAN_RATE_LIMIT_PER_MINUTE", DEFAULT_SCANS_PER_WINDOW),
} as const;

/** Each registration request texts a code, which costs money, so it is limited per IP address. */
export const eventRegistrationRateLimit = {
    windowSeconds: 60,
    /** Raise it (EVENT_REGISTRATION_RATE_LIMIT_PER_MINUTE) for automated test runs from one address. */
    maxRequests: positiveIntFromEnv("EVENT_REGISTRATION_RATE_LIMIT_PER_MINUTE", 5),
} as const;

/**
 * How many reverse proxies sit in front of the API (TRUST_PROXY). Behind a proxy or load
 * balancer every request appears to come from the proxy's address unless the API is told to
 * read the real client address from X-Forwarded-For, and trusting that header without a proxy
 * would let anyone fake their IP. Undefined (the default) means no proxy: use the socket address.
 */
export const trustedProxyHops: number | undefined = (() => {
    const raw = process.env.TRUST_PROXY?.trim();
    if (!raw) return undefined;

    const hops = Number(raw);
    if (!Number.isInteger(hops) || hops < 0) {
        throw new Error(`TRUST_PROXY must be the number of proxies in front of the API (e.g. 1), got "${raw}"`);
    }
    return hops;
})();
