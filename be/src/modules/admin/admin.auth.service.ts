import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { comparePassword } from "../../utils/password.util.js";
import { generateAccessToken, generateRefreshToken, hashRefreshToken } from "../../utils/jwt.util.js";

const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const login = async (email: string, password: string, userAgent?: string, ipAddress?: string) => {
    const admin = await prisma.adminUser.findUnique({ where: { email } });

    if (!admin) {
        throw new AppError("Invalid email or password", 401);
    }

    const isValidPassword = await comparePassword(password, admin.passwordHash);
    if (!isValidPassword) {
        throw new AppError("Invalid email or password", 401);
    }

    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

    const session = await prisma.adminSession.create({
        data: {
            adminId: admin.id,
            refreshTokenHash,
            expiresAt,
            ...(userAgent !== undefined && { userAgent }),
            ...(ipAddress !== undefined && { ipAddress }),
        },
    });

    const accessToken = generateAccessToken(admin.id, session.id, "admin");

    return { admin, accessToken, refreshToken };
};

const refresh = async (refreshToken: string, userAgent?: string, ipAddress?: string) => {
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const session = await prisma.adminSession.findUnique({ where: { refreshTokenHash } });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
        throw new AppError("Invalid or expired refresh token", 401);
    }

    const newRefreshToken = generateRefreshToken();
    const newRefreshTokenHash = hashRefreshToken(newRefreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

    const updatedSession = await prisma.adminSession.update({
        where: { id: session.id },
        data: {
            refreshTokenHash: newRefreshTokenHash,
            expiresAt,
            lastUsedAt: new Date(),
            ...(userAgent !== undefined && { userAgent }),
            ...(ipAddress !== undefined && { ipAddress }),
        },
    });

    const accessToken = generateAccessToken(session.adminId, updatedSession.id, "admin");

    return { accessToken, refreshToken: newRefreshToken };
};

const logout = async (refreshToken: string) => {
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const session = await prisma.adminSession.findUnique({ where: { refreshTokenHash } });

    if (session && !session.revokedAt) {
        await prisma.adminSession.update({
            where: { id: session.id },
            data: { revokedAt: new Date() },
        });
    }
};

export default {
    login,
    refresh,
    logout,
};
