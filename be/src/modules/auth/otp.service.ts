import { randomInt } from "node:crypto";
import { redisClient } from "../../utils/redis.util.js";
import { AppError } from "../../utils/AppError.js";
import { sendSmsImmediate } from "../sms/sms.service.js";

/** A code issued for one purpose can never be used for another (a sign-up code cannot reset a password). */
export type OtpPurpose = "signup" | "reset" | "event-entry";

const OTP_TTL_SECONDS = 10 * 60;
/** Each SMS costs gateway credit, so a phone can request a new code at most once a minute. */
const RESEND_COOLDOWN_SECONDS = 60;
/** After this many wrong guesses the code is burned and a new one must be requested. */
const MAX_WRONG_ATTEMPTS = 5;
/** How long a verified sign-up phone stays valid for completing the sign-up form. */
const VERIFIED_TTL_SECONDS = 30 * 60;

const keys = (purpose: OtpPurpose, phoneNumber: string) => ({
    code: `otp:${purpose}:${phoneNumber}`,
    attempts: `otp_attempts:${purpose}:${phoneNumber}`,
    cooldown: `otp_cooldown:${purpose}:${phoneNumber}`,
    verified: `otp_verified:${purpose}:${phoneNumber}`,
});

const MESSAGES: Record<OtpPurpose, (code: string) => string> = {
    signup: (code) => `Your PakLink verification code is ${code}. It expires in 10 minutes.`,
    reset: (code) => `Your PakLink password reset code is ${code}. It expires in 10 minutes. If you did not ask for this, ignore this message.`,
    "event-entry": (code) => `Your PakLink parking code is ${code}. Tell it to the gate staff. If you are not at an event gate, ignore this message.`,
};

const generateCode = () => randomInt(100_000, 1_000_000).toString();

const assertNoCooldown = async (cooldownKey: string) => {
    const cooldownLeft = await redisClient.ttl(cooldownKey);
    if (cooldownLeft > 0) {
        throw new AppError(`Please wait ${cooldownLeft} seconds before requesting another code.`, 429);
    }
};

/**
 * Applies the same resend cooldown as `issueOtp` without sending anything. Used for numbers
 * with no account, so the cooldown cannot reveal which numbers are registered.
 */
export const throttleWithoutSending = async (phoneNumber: string, purpose: OtpPurpose): Promise<void> => {
    const key = keys(purpose, phoneNumber);
    await assertNoCooldown(key.cooldown);
    await redisClient.setEx(key.cooldown, RESEND_COOLDOWN_SECONDS, "1");
};

/** Creates a code, texts it (with an optional extra sentence), and starts the resend cooldown. Nothing is kept if the SMS fails. */
export const issueOtp = async (phoneNumber: string, purpose: OtpPurpose, note?: string): Promise<void> => {
    const key = keys(purpose, phoneNumber);
    await assertNoCooldown(key.cooldown);

    const code = generateCode();
    await redisClient.setEx(key.code, OTP_TTL_SECONDS, code);
    await redisClient.del(key.attempts);

    try {
        await sendSmsImmediate(phoneNumber, note ? `${MESSAGES[purpose](code)} ${note}` : MESSAGES[purpose](code));
    } catch (error) {
        await redisClient.del(key.code);
        throw error;
    }

    await redisClient.setEx(key.cooldown, RESEND_COOLDOWN_SECONDS, "1");
};

/** Checks a code and deletes it on success so it cannot be replayed. */
export const consumeOtp = async (phoneNumber: string, purpose: OtpPurpose, code: string): Promise<void> => {
    const key = keys(purpose, phoneNumber);

    const storedCode = await redisClient.get(key.code);
    if (!storedCode) {
        throw new AppError("OTP expired or not requested", 400);
    }

    if (storedCode !== code) {
        const attempts = await redisClient.incr(key.attempts);
        await redisClient.expire(key.attempts, OTP_TTL_SECONDS);
        if (attempts >= MAX_WRONG_ATTEMPTS) {
            await redisClient.del([key.code, key.attempts]);
            throw new AppError("Too many wrong codes. Please request a new one.", 400);
        }
        throw new AppError("Invalid OTP", 400);
    }

    await redisClient.del([key.code, key.attempts]);
};

export const markPhoneVerified = async (phoneNumber: string, purpose: OtpPurpose): Promise<void> => {
    await redisClient.setEx(keys(purpose, phoneNumber).verified, VERIFIED_TTL_SECONDS, "true");
};

export const isPhoneVerified = async (phoneNumber: string, purpose: OtpPurpose): Promise<boolean> =>
    (await redisClient.get(keys(purpose, phoneNumber).verified)) === "true";

export const clearPhoneVerified = async (phoneNumber: string, purpose: OtpPurpose): Promise<void> => {
    await redisClient.del(keys(purpose, phoneNumber).verified);
};
