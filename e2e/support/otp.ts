import { createClient } from "redis";
import { requireE2eEnv } from "./env";

/** Codes are scoped to what they are for, so a sign-up code can never reset a password. */
export type OtpPurpose = "signup" | "reset" | "event-entry";

/**
 * The backend stores OTPs in Redis (`otp:<purpose>:<phone>`) and, in E2E runs, only logs
 * the SMS. Reading the key directly is how the suite plays the role of the phone.
 */
export async function readOtp(phoneNumber: string, purpose: OtpPurpose = "signup"): Promise<string> {
  const client = createClient({ url: requireE2eEnv("E2E_REDIS_URL") });
  await client.connect();
  try {
    const otp = await client.get(`otp:${purpose}:${phoneNumber}`);
    if (!otp) {
      throw new Error(`No ${purpose} OTP found in Redis for ${phoneNumber}`);
    }
    return otp;
  } finally {
    await client.quit();
  }
}

/**
 * With SMS_DRIVER=console the backend keeps each phone's recent texts in Redis
 * (`sms:console:<phone>`, newest first). Polls until one matches, like reading the phone.
 */
export async function waitForSms(phoneNumber: string, pattern: RegExp, timeoutMs = 15_000): Promise<RegExpMatchArray> {
  const client = createClient({ url: requireE2eEnv("E2E_REDIS_URL") });
  await client.connect();
  try {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      for (const message of await client.lRange(`sms:console:${phoneNumber}`, 0, -1)) {
        const match = message.match(pattern);
        if (match) return match;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(`No SMS to ${phoneNumber} matched ${pattern} within ${timeoutMs}ms`);
  } finally {
    await client.quit();
  }
}
