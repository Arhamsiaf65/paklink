import type { Request, Response } from "express";
import authService from "./auth.service.js";
import { generateUniqueUserName } from "./username.js";
import {
    signUpSchema,
    loginSchema,
    updatePasswordSchema,
    updateProfileSchema,
    sendOtpSchema,
    verifyOtpSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
} from "./auth.schema.js";
import { AppError } from "../../utils/AppError.js";

const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true, // Ensures cookies are only sent over HTTPS (or localhost in most browsers)
    sameSite: "lax" as const,
};

/** Keeps a specific status (e.g. 429 for the resend cooldown); anything else becomes a 400 with its message. */
const toClientError = (error: unknown, fallback: string): AppError =>
    error instanceof AppError ? error : new AppError(error instanceof Error && error.message ? error.message : fallback, 400);

const sendOtp = async (req: Request, res: Response) => {
    const { phoneNumber } = sendOtpSchema.parse(req.body);
    try {
        await authService.sendSignUpOtp(phoneNumber);
    } catch (error) {
        throw toClientError(error, "Failed to send OTP");
    }
    res.status(200).json({ message: "OTP sent successfully", phoneNumber });
};

const verifyOtp = async (req: Request, res: Response) => {
    const { phoneNumber, otp } = verifyOtpSchema.parse(req.body);
    try {
        await authService.verifySignUpOtp(phoneNumber, otp);
    } catch (error) {
        throw toClientError(error, "Failed to verify OTP");
    }
    res.status(200).json({ message: "Phone number verified", phoneNumber });
};

/** Always answers the same way, whether or not the number has an account. */
const forgotPassword = async (req: Request, res: Response) => {
    const { phoneNumber } = forgotPasswordSchema.parse(req.body);
    try {
        await authService.requestPasswordReset(phoneNumber);
    } catch (error) {
        throw toClientError(error, "Failed to send the reset code");
    }
    res.status(200).json({ message: "If this number has a PakLink account, a reset code has been sent.", phoneNumber });
};

const resetPassword = async (req: Request, res: Response) => {
    const { phoneNumber, otp, newPassword } = resetPasswordSchema.parse(req.body);
    try {
        await authService.resetPassword(phoneNumber, otp, newPassword);
    } catch (error) {
        throw toClientError(error, "Failed to reset the password");
    }
    res.status(200).json({ message: "Password updated. Please sign in with your new password." });
};

const signUp = async (req: Request, res: Response) => {
    const { displayName, password, phoneNumber } = signUpSchema.parse(req.body);

    const generatedUserName = await generateUniqueUserName(displayName);

    let session: Awaited<ReturnType<typeof authService.signUp>>;
    try {
        session = await authService.signUp(
            { displayName, userName: generatedUserName, phoneNumber, password },
            req.headers["user-agent"],
            req.ip,
        );
    } catch (error: any) {
        throw new AppError(error.message || "Failed to sign up", 400);
    }

    // A fresh signup is signed in immediately, with the same cookies as a login.
    res.cookie("accessToken", session.accessToken, { ...COOKIE_OPTIONS, maxAge: 15 * 60 * 1000 }); // 15 mins
    res.cookie("refreshToken", session.refreshToken, { ...COOKIE_OPTIONS, maxAge: 30 * 24 * 60 * 60 * 1000 }); // 30 days

    res.status(201).json({
        message: "User created successfully",
        user: session.user,
        accessToken: session.accessToken,
    });
};

const login = async (req: Request, res: Response) => {
    const { identifier, password } = loginSchema.parse(req.body);

    const userAgent = req.headers["user-agent"];
    const ipAddress = req.ip;

    try {
        const { user, accessToken, refreshToken } = await authService.login(identifier, password, userAgent, ipAddress);

        res.cookie("accessToken", accessToken, { ...COOKIE_OPTIONS, maxAge: 15 * 60 * 1000 }); // 15 mins
        res.cookie("refreshToken", refreshToken, { ...COOKIE_OPTIONS, maxAge: 30 * 24 * 60 * 60 * 1000 }); // 30 days

        res.status(200).json({
            message: "Login successful",
            user,
            accessToken,
        });
    } catch (error: any) {
        throw new AppError("Incorrect phone number, username or password", 401);
    }
};

const refresh = async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
        throw new AppError("Refresh token missing", 401);
    }

    const userAgent = req.headers["user-agent"];
    const ipAddress = req.ip;

    try {
        const tokens = await authService.refresh(refreshToken, userAgent, ipAddress);

        res.cookie("accessToken", tokens.accessToken, { ...COOKIE_OPTIONS, maxAge: 15 * 60 * 1000 }); // 15 mins
        // Null when this call raced a rotation: the browser already holds the newer refresh cookie, so leave it be.
        if (tokens.refreshToken) {
            res.cookie("refreshToken", tokens.refreshToken, { ...COOKIE_OPTIONS, maxAge: 30 * 24 * 60 * 60 * 1000 }); // 30 days
        }

        res.status(200).json({
            message: "Token refreshed successfully",
            accessToken: tokens.accessToken,
        });
    } catch (error: any) {
        throw new AppError("Invalid or expired refresh token", 401);
    }
};

const logout = async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken) {
        await authService.logout(refreshToken);
    }

    res.clearCookie("accessToken", COOKIE_OPTIONS);
    res.clearCookie("refreshToken", COOKIE_OPTIONS);

    res.status(200).json({ message: "Logged out successfully" });
};

const updatePassword = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    const { oldPassword, newPassword } = updatePasswordSchema.parse(req.body);

    try {
        await authService.updatePassword(userId, oldPassword, newPassword);
    } catch (error: any) {
        throw new AppError(error.message || "Failed to update password", 400);
    }

    // Since all sessions are revoked, clear the cookies
    res.clearCookie("accessToken", COOKIE_OPTIONS);
    res.clearCookie("refreshToken", COOKIE_OPTIONS);

    res.status(200).json({ message: "Password updated successfully, please log in again" });
};

const logoutAll = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    await authService.logoutAll(userId);

    res.clearCookie("accessToken", COOKIE_OPTIONS);
    res.clearCookie("refreshToken", COOKIE_OPTIONS);

    res.status(200).json({ message: "Logged out from all devices successfully" });
};

const me = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    try {
        const user = await authService.getMe(userId);
        res.status(200).json({ user });
    } catch (error: any) {
        throw new AppError(error.message || "User not found", 404);
    }
};

const getSessions = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    try {
        const sessions = await authService.getActiveSessions(userId);
        res.status(200).json({ sessions });
    } catch (error: any) {
        throw new AppError("Failed to fetch sessions", 500);
    }
};

const revokeSession = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    const { id } = req.params;

    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }
    if (!id) {
        throw new AppError("Session ID is required", 400);
    }

    try {
        await authService.revokeSpecificSession(id as string, userId);
        res.status(200).json({ message: "Session revoked successfully" });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to revoke session", 400);
    }
};

const updateProfile = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    const data = updateProfileSchema.parse(req.body);

    try {
        const user = await authService.updateProfile(userId, data as any);
        res.status(200).json({ message: "Profile updated successfully", user });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to update profile", 400);
    }
};

export default {
    signUp,
    login,
    refresh,
    logout,
    updatePassword,
    logoutAll,
    me,
    getSessions,
    revokeSession,
    updateProfile,
    sendOtp,
    verifyOtp,
    forgotPassword,
    resetPassword,
};