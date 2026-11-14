import type { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { AppError } from "../../utils/AppError.js";
import pushService from "./push.service.js";

export const getPublicKey = catchAsync(async (_req: Request, res: Response) => {
    res.status(200).json({ status: "success", data: { publicKey: pushService.getPublicKey() } });
});

export const subscribe = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const { endpoint, keys } = req.body;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
        throw new AppError("Invalid push subscription payload", 400);
    }

    await pushService.subscribe(userId, { endpoint, keys });
    res.status(201).json({ status: "success" });
});

export const unsubscribe = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const { endpoint } = req.body;
    if (typeof endpoint !== "string" || !endpoint) throw new AppError("endpoint is required", 400);

    await pushService.unsubscribe(userId, endpoint);
    res.status(200).json({ status: "success" });
});
