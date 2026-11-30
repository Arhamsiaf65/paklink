import type { Request, Response } from "express";
import userService from "./user.service.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { changePasswordSchema, quietHoursSchema } from "./user.validation.js";

const getProfile = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    try {
        const profile = await userService.getProfile(userId);
        res.status(200).json({ user: profile });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to fetch profile", error.statusCode || 400);
    }
};

const updateProfile = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const { displayName } = req.body;

    try {
        const profile = await userService.updateProfile(userId, displayName);
        res.status(200).json({ message: "Profile updated successfully", user: profile });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to update profile", error.statusCode || 400);
    }
};

const updateQuietHours = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const parsed = quietHoursSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Invalid quiet hours", 400);

    const profile = await userService.updateQuietHours(userId, parsed.data.quietHours);
    res.status(200).json({ user: profile });
});

const changePassword = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Invalid password", 400);
    const { currentPassword, newPassword } = parsed.data;

    try {
        await userService.changePassword(userId, currentPassword, newPassword);
        res.status(200).json({ message: "Password updated successfully" });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to change password", error.statusCode || 400);
    }
};

const getActivity = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    try {
        const activity = await userService.getActivity(userId);
        res.status(200).json({ activity });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to fetch activity", error.statusCode || 400);
    }
};

export default {
    getProfile,
    updateProfile,
    updateQuietHours,
    changePassword,
    getActivity,
};
