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

export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.cookies?.accessToken || req.headers.authorization?.split(" ")[1];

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
