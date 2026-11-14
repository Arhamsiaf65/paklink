import jwt from "jsonwebtoken";
import crypto from "node:crypto";

const MIN_SECRET_LENGTH = 32;

// Fail at startup rather than silently signing tokens with a guessable default:
// anyone who knows the fallback could forge an access token for any user.
const resolveAccessSecret = (): string => {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
        throw new Error(
            `JWT_ACCESS_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters ` +
            `(generate one with: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")`
        );
    }
    return secret;
};

const JWT_ACCESS_SECRET = resolveAccessSecret();

// The audience separates driver tokens from platform-admin tokens, so one can never
// be replayed against the other's routes.
export type TokenAudience = "user" | "admin";

export interface AccessTokenPayload {
    sub: string;
    sessionId: string;
}

// Access token will include both the subject id and its sessionId.
export const generateAccessToken = (subjectId: string, sessionId: string, audience: TokenAudience) => {
    return jwt.sign({ sub: subjectId, sessionId }, JWT_ACCESS_SECRET, { expiresIn: "15m", audience });
};

export const verifyAccessToken = (token: string, audience: TokenAudience) => {
    return jwt.verify(token, JWT_ACCESS_SECRET, { audience }) as AccessTokenPayload;
};

// Refresh token is a secure random string (stateless/opaque to the client).
export const generateRefreshToken = () => {
    return crypto.randomBytes(32).toString("hex");
};

// Hash the refresh token using SHA-256 for secure storage.
export const hashRefreshToken = (token: string) => {
    return crypto.createHash("sha256").update(token).digest("hex");
};
