import { z } from "zod";

/**
 * Password policy for user accounts. parklink-web/src/lib/password-policy.ts mirrors it so forms explain the rules
 * before submitting; this copy is the one that is enforced.
 */
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignores everything after 72 bytes, so a longer password would silently be cut short. */
export const PASSWORD_MAX_BYTES = 72;

interface CharacterRule {
    pattern: RegExp;
    message: string;
}

const CHARACTER_RULES: readonly CharacterRule[] = [
    { pattern: /[a-z]/, message: "Password must include a lowercase letter" },
    { pattern: /[A-Z]/, message: "Password must include an uppercase letter" },
    { pattern: /\d/, message: "Password must include a number" },
    { pattern: /[^A-Za-z0-9\s]/, message: "Password must include a symbol (for example ! @ # - _)" },
];

/**
 * Passwords that meet the character rules but appear near the top of breached-password lists, compared without
 * case, spaces or symbols ("Password@123" and "password123" are the same entry).
 */
const COMMON_PASSWORDS = new Set([
    "password1", "password12", "password123", "password1234", "passw0rd", "p4ssw0rd", "qwerty123", "qwerty1234",
    "qwertyuiop1", "abcd1234", "abc12345", "abc123456", "admin123", "admin1234", "welcome1", "welcome123",
    "letmein1", "iloveyou1", "pakistan1", "pakistan123", "pakistan786", "pakistan1947", "lahore123", "karachi123",
    "islamabad123", "paklink123", "parklink123", "changeme1", "test1234", "123456789a", "1q2w3e4r", "zaq12wsx",
]);

const normaliseForBlocklist = (password: string) => password.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Every rule the password breaks, in the order a person would fix them. Empty means the password is acceptable. */
export const passwordProblems = (password: string): string[] => {
    const problems: string[] = [];
    if (password.length < PASSWORD_MIN_LENGTH) problems.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
    if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) problems.push(`Password must be at most ${PASSWORD_MAX_BYTES} characters`);
    if (password !== password.trim()) problems.push("Password must not start or end with a space");
    for (const rule of CHARACTER_RULES) {
        if (!rule.pattern.test(password)) problems.push(rule.message);
    }
    if (COMMON_PASSWORDS.has(normaliseForBlocklist(password))) problems.push("This password is too common; choose another");
    return problems;
};

/** zod schema for any password a user chooses (sign-up, reset, change). Signing in still accepts any stored password. */
export const strongPasswordSchema = z.string().superRefine((password, context) => {
    for (const message of passwordProblems(password)) {
        context.addIssue({ code: "custom", message });
    }
});
