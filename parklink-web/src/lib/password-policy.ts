import type { Rule } from "antd/es/form";

/**
 * Mirrors be/src/utils/password-policy.ts so the forms explain the rules before submitting.
 * The backend copy is the one that is enforced; keep the two in step.
 */
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignores everything after 72 bytes, so a longer password would silently be cut short. */
export const PASSWORD_MAX_BYTES = 72;

export interface PasswordRequirement {
  key: string;
  label: string;
  isMet: (password: string) => boolean;
}

/** What the checklist under a new-password field shows, in the order a person would fix them. */
export const PASSWORD_REQUIREMENTS: readonly PasswordRequirement[] = [
  { key: "length", label: `At least ${PASSWORD_MIN_LENGTH} characters`, isMet: (password) => password.length >= PASSWORD_MIN_LENGTH },
  { key: "lower", label: "A lowercase letter", isMet: (password) => /[a-z]/.test(password) },
  { key: "upper", label: "An uppercase letter", isMet: (password) => /[A-Z]/.test(password) },
  { key: "number", label: "A number", isMet: (password) => /\d/.test(password) },
  { key: "symbol", label: "A symbol, e.g. ! @ # - _", isMet: (password) => /[^A-Za-z0-9\s]/.test(password) },
];

/** Compared without case, spaces or symbols, as on the backend. */
const COMMON_PASSWORDS = new Set([
  "password1", "password12", "password123", "password1234", "passw0rd", "p4ssw0rd", "qwerty123", "qwerty1234",
  "qwertyuiop1", "abcd1234", "abc12345", "abc123456", "admin123", "admin1234", "welcome1", "welcome123",
  "letmein1", "iloveyou1", "pakistan1", "pakistan123", "pakistan786", "pakistan1947", "lahore123", "karachi123",
  "islamabad123", "paklink123", "parklink123", "changeme1", "test1234", "123456789a", "1q2w3e4r", "zaq12wsx",
]);

const byteLength = (value: string) => new TextEncoder().encode(value).length;

/** The first rule the password breaks, or null when it is acceptable. */
export function firstPasswordProblem(password: string): string | null {
  const unmet = PASSWORD_REQUIREMENTS.find((requirement) => !requirement.isMet(password));
  if (unmet) return `Password needs ${unmet.label.charAt(0).toLowerCase()}${unmet.label.slice(1)}.`;
  if (byteLength(password) > PASSWORD_MAX_BYTES) return `Use at most ${PASSWORD_MAX_BYTES} characters.`;
  if (password !== password.trim()) return "Don't start or end the password with a space.";
  if (COMMON_PASSWORDS.has(password.toLowerCase().replace(/[^a-z0-9]/g, ""))) return "This password is too common. Choose another.";
  return null;
}

/** antd rule for every field where a user chooses a password (sign-up, reset, change). */
export const strongPasswordRule: Rule = {
  validator: (_rule, value?: string) => {
    if (!value) return Promise.resolve();
    const problem = firstPasswordProblem(value);
    return problem ? Promise.reject(new Error(problem)) : Promise.resolve();
  },
};
