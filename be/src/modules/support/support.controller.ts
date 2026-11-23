import type { Request, Response } from "express";
import { z } from "zod";
import supportService from "./support.service.js";
import { AppError } from "../../utils/AppError.js";

const newQuerySchema = z.object({
    subject: z.string().trim().min(3, "Please give your request a short title").max(120),
    message: z.string().trim().min(10, "Please describe the problem in a sentence or two").max(2000),
    email: z.union([z.string().trim().email("Enter a valid email address").max(200), z.literal("")]).default(""),
});

const createQuery = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);
    const parsed = newQuerySchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
    const query = await supportService.createQuery(userId, parsed.data);
    res.status(201).json({ query });
};

const listOwnQueries = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);
    res.json({ queries: await supportService.listOwnQueries(userId) });
};

export default { createQuery, listOwnQueries };
