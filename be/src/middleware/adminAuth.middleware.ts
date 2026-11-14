import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt.util.js";
import { prisma } from "../lib/prisma.js";

declare global {
    namespace Express {
        interface Request {
            admin?: {
                id: string;
                role: string;
            };
        }
    }
}

export const requireAdminAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.cookies?.adminAccessToken || req.headers.authorization?.split(" ")[1];

        if (!token) {
            return res.status(401).json({ error: "Unauthorized: Admin access token missing" });
        }

        const decoded = verifyAccessToken(token, "admin");
        
        // Ensure the decoded token is valid and corresponds to an AdminUser
        const adminUser = await prisma.adminUser.findUnique({
            where: { id: decoded.sub }
        });

        if (!adminUser) {
            return res.status(401).json({ error: "Unauthorized: Admin user not found" });
        }

        req.admin = {
            id: adminUser.id,
            role: adminUser.role,
        };

        next();
    } catch (error: any) {
        return res.status(401).json({ error: "Unauthorized: Invalid or expired access token" });
    }
};
