import type { Rule } from "antd/es/form";

/** Pakistani mobile numbers are 10 digits after the country code and always start with 3. */
const NATIONAL_MOBILE = /^3\d{9}$/;

/**
 * Same rules as the backend (be/src/utils/phone.ts): accepts "03001234567", "3001234567",
 * "+92 300 1234567", "923001234567" or "0092...", with spaces or dashes, and returns
 * "+923001234567", or null when it is not a Pakistani mobile number.
 */
export function normalizePakistaniMobile(raw: string): string | null {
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
}

/** "+923001234567" -> "0300 1234567", the way people write their number in Pakistan. */
export function formatPakistaniMobile(raw: string): string {
  const normalized = normalizePakistaniMobile(raw);
  if (!normalized) return raw;
  const national = normalized.slice(3);
  return `0${national.slice(0, 3)} ${national.slice(3)}`;
}

export const PHONE_PLACEHOLDER = "03001234567";
export const PHONE_FORMAT_MESSAGE = "Enter a Pakistani mobile number, e.g. 03001234567";

/** antd Form rule for any phone field; empty values are left to a separate `required` rule. */
export const pakistaniMobileRule: Rule = {
  validator: (_rule, value?: string) =>
    !value || normalizePakistaniMobile(value) ? Promise.resolve() : Promise.reject(new Error(PHONE_FORMAT_MESSAGE)),
};
