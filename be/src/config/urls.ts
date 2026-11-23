/**
 * Two different URL settings, deliberately kept apart:
 *  - FRONT_END_URL: comma-separated list of origins allowed by CORS (web app, admin panel, ...).
 *  - WEB_APP_URL:   the single public base URL of the web app, used to build links that leave
 *                   the backend (SMS chat links, Stripe redirects). Never derived from a request,
 *                   so a client cannot redirect users to a domain of its choosing.
 */

const parseOrigins = (raw: string | undefined): string[] =>
    (raw ?? "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);

const resolveWebAppUrl = (): string => {
    const raw = process.env.WEB_APP_URL?.trim();
    if (!raw) {
        throw new Error("WEB_APP_URL must be set to the web app's public base URL (e.g. http://localhost:3001)");
    }
    const url = new URL(raw); // throws on malformed values
    return url.origin;
};

export const allowedOrigins: readonly string[] = parseOrigins(process.env.FRONT_END_URL);

export const webAppUrl: string = resolveWebAppUrl();

// Printed sticker QR codes carry this address for the life of the sticker; a localhost one would be useless on a real phone.
const isLocalAddress = ["localhost", "127.0.0.1", "0.0.0.0"].includes(new URL(webAppUrl).hostname);
if (process.env.NODE_ENV === "production" && isLocalAddress) {
    console.warn(`[config] WEB_APP_URL is ${webAppUrl} in production: SMS links and printed QR codes will not open on other devices.`);
}

/** Absolute link into the web app, e.g. webAppLink("/contact/o/abc"). */
export const webAppLink = (path: string): string => new URL(path, webAppUrl).toString();
