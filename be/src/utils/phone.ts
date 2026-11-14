import { z } from "zod";

/** Pakistani mobile numbers are 10 digits after the country code and always start with 3. */
const NATIONAL_MOBILE = /^3\d{9}$/;

/**
 * Turns any common way of writing a Pakistani mobile number into the stored
 * international form "+923001234567". Accepts "+92 300 1234567", "923001234567",
 * "0092300...", "03001234567" and "3001234567", with spaces, dashes or brackets.
 * Returns null when the input is not a Pakistani mobile number.
 */
export const normalizePakistaniMobile = (raw: string): string | null => {
    const digits = raw.replace(/[\s\-().]/g, "");
    if (!/^\+?\d+$/.test(digits)) return null;

    const unsigned = digits.replace(/^\+/, "");
    const national = unsigned.startsWith("0092")
        ? unsigned.slice(4)
        : unsigned.startsWith("92") && unsigned.length === 12
          ? unsigned.slice(2)
          : unsigned.startsWith("0")
            ? unsigned.slice(1)
            : unsigned;

    return NATIONAL_MOBILE.test(national) ? `+92${national}` : null;
};

export const PHONE_FORMAT_MESSAGE = "Enter a Pakistani mobile number, e.g. 03001234567";

/** Zod field that accepts any common spelling of a Pakistani mobile and outputs "+923001234567". */
export const pakistaniMobileSchema = z.string().trim().transform((value, context) => {
    const normalized = normalizePakistaniMobile(value);
    if (!normalized) {
        context.addIssue({ code: "custom", message: PHONE_FORMAT_MESSAGE });
        return z.NEVER;
    }
    return normalized;
});
