import { randomInt } from "node:crypto";
import authRepository from "./auth.repository.js";

const MAX_ATTEMPTS = 8;
const FALLBACK_BASE = "user";

const baseFromDisplayName = (displayName: string) =>
    displayName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20) || FALLBACK_BASE;

/**
 * Builds a unique handle like "alikhan4821" from a display name. Common names collide
 * on short suffixes, so each attempt is checked, and the suffix grows if one keeps clashing.
 */
export const generateUniqueUserName = async (displayName: string): Promise<string> => {
    const base = baseFromDisplayName(displayName);

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const digits = attempt < MAX_ATTEMPTS / 2 ? 4 : 8;
        const candidate = `${base}${randomInt(10 ** (digits - 1), 10 ** digits)}`;
        if (!(await authRepository.isUserNameTaken(candidate))) {
            return candidate;
        }
    }
    throw new Error("Could not generate a unique username; please try again");
};
