import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";

export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        if (!req.user || !req.user.userId) {
            return res.status(401).json({ error: "Unauthorized: Missing user context" });
        }

        const user = await prisma.user.findUnique({
            where: { id: req.user.userId },
            select: { systemRole: true }
        });

        if (!user) {
            return res.status(401).json({ error: "Unauthorized: User not found" });
        }

        if (user.systemRole !== "ADMIN") {
            return res.status(403).json({ error: "Forbidden: Admin privileges required" });
        }

        next();
    } catch (error: any) {
        return res.status(500).json({ error: "Internal server error during authorization" });
    }
};
