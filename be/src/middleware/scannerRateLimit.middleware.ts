import { createRateLimiter } from "./rateLimit.middleware.js";
import { scanRateLimit } from "../config/rateLimits.js";

/**
 * The three things a stranger can do after scanning a sticker, each limited per IP address:
 * look the vehicle up, open a chat with the owner, or send the owner an alert. The last two
 * accept a plate or sticker code directly, so limiting only the lookup would be easy to bypass.
 */
const limiterFor = (name: string, message: string) => createRateLimiter({ name, message, ...scanRateLimit });

export const scanLookupLimiter = limiterFor("scan-lookup", "You are scanning too quickly.");
export const scanChatLimiter = limiterFor("scan-chat", "Too many chats started from this connection.");
export const scanAlertLimiter = limiterFor("scan-alert", "Too many alerts sent from this connection.");

/**
 * Live camera frames arrive about twice a second while someone checks a car, so this allowance is far
 * larger than the lookup ones. It only gates plate readings, which reveal nothing about who owns a car.
 */
const READ_PLATE_FRAMES_PER_MINUTE = 150;
export const scanReadPlateLimiter = createRateLimiter({
    name: "scan-read-plate",
    message: "Too many camera frames from this connection.",
    windowSeconds: 60,
    maxRequests: READ_PLATE_FRAMES_PER_MINUTE,
});
