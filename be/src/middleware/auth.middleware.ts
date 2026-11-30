import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt.util.js";

declare global {
    namespace Express {
        interface Request {
            user?: {
                userId: string;
                sessionId: string;
            };
        }
    }
}

/**
 * The access token from the Authorization header, falling back to the cookie. The header wins: it is what the web app
 * just refreshed, whereas a cookie can be stale or belong to an account signed in earlier in the same browser.
 */
export const readAccessToken = (req: Request): string | undefined => {
    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
        const token = header.slice("Bearer ".length).trim();
        if (token) return token;
    }
    const cookie = req.cookies?.accessToken;
    return typeof cookie === "string" && cookie ? cookie : undefined;
};

export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = readAccessToken(req);

        if (!token) {
            return res.status(401).json({ error: "Unauthorized: Access token missing" });
        }

        // Admin tokens carry the "admin" audience and are rejected here.
        const decoded = verifyAccessToken(token, "user");

        req.user = {
            userId: decoded.sub,
            sessionId: decoded.sessionId,
        };

        next();
    } catch (error: any) {
        // Token is invalid or expired
        return res.status(401).json({ error: "Unauthorized: Invalid or expired access token" });
    }
};
