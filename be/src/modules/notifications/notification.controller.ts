import type { Request, Response } from "express";
import { z } from "zod";
import { catchAsync } from "../../utils/catchAsync.js";
import { AppError } from "../../utils/AppError.js";
import notificationService from "./notification.service.js";

const idSchema = z.string().uuid();

const requireUserId = (req: Request): string => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);
    return userId;
};

const requireNotificationId = (req: Request): string => {
    const parsed = idSchema.safeParse(req.params.id);
    if (!parsed.success) throw new AppError("Invalid notification id", 400);
    return parsed.data;
};

const list = catchAsync(async (req: Request, res: Response) => {
    const notifications = await notificationService.list(requireUserId(req));
    res.status(200).json({ notifications });
});

const markRead = catchAsync(async (req: Request, res: Response) => {
    await notificationService.markRead(requireUserId(req), requireNotificationId(req));
    res.status(204).end();
});

const markAllRead = catchAsync(async (req: Request, res: Response) => {
    await notificationService.markAllRead(requireUserId(req));
    res.status(204).end();
});

const clear = catchAsync(async (req: Request, res: Response) => {
    await notificationService.clear(requireUserId(req), requireNotificationId(req));
    res.status(204).end();
});

const clearAll = catchAsync(async (req: Request, res: Response) => {
    await notificationService.clearAll(requireUserId(req));
    res.status(204).end();
});

export default { list, markRead, markAllRead, clear, clearAll };
