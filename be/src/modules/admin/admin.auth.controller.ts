import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { z } from "zod";
import adminAuthService from "./admin.auth.service.js";

const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
};

const adminLoginSchema = z.object({
    email: z.string().email("Invalid email format"),
    password: z.string().min(6, "Password must be at least 6 characters"),
});

export const adminLogin = catchAsync(async (req: Request, res: Response) => {
    const { email, password } = adminLoginSchema.parse(req.body);
    const userAgent = req.headers["user-agent"];
    const ipAddress = req.ip;

    const { admin, accessToken, refreshToken } = await adminAuthService.login(email, password, userAgent, ipAddress);

    // Map the admin user object to match what the frontend expects for useAuthStore
    const userPayload = {
        id: admin.id,
        email: admin.email,
        displayName: admin.displayName,
        systemRole: admin.role,
        phoneNumber: null,
    };

    res.cookie("adminAccessToken", accessToken, { ...COOKIE_OPTIONS, maxAge: 15 * 60 * 1000 });
    res.cookie("adminRefreshToken", refreshToken, { ...COOKIE_OPTIONS, maxAge: 30 * 24 * 60 * 60 * 1000 });

    res.status(200).json({
        message: "Admin login successful",
        data: {
            user: userPayload,
            token: accessToken,
        },
    });
});

export const adminRefresh = catchAsync(async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.adminRefreshToken;

    if (!refreshToken) {
        throw new AppError("Refresh token missing", 401);
    }

    const userAgent = req.headers["user-agent"];
    const ipAddress = req.ip;

    const tokens = await adminAuthService.refresh(refreshToken, userAgent, ipAddress);

    res.cookie("adminAccessToken", tokens.accessToken, { ...COOKIE_OPTIONS, maxAge: 15 * 60 * 1000 });
    res.cookie("adminRefreshToken", tokens.refreshToken, { ...COOKIE_OPTIONS, maxAge: 30 * 24 * 60 * 60 * 1000 });

    res.status(200).json({
        message: "Token refreshed successfully",
        data: { token: tokens.accessToken },
    });
});

export const adminLogout = catchAsync(async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.adminRefreshToken;

    if (refreshToken) {
        await adminAuthService.logout(refreshToken);
    }

    res.clearCookie("adminAccessToken", COOKIE_OPTIONS);
    res.clearCookie("adminRefreshToken", COOKIE_OPTIONS);

    res.status(200).json({ message: "Admin logged out successfully" });
});
