import { type CreateSessionInput, type SignUpInput } from "./auth.types.js";
import authRepository from "./auth.repository.js";
import { hashPassword, comparePassword } from "../../utils/password.util.js";
import { generateAccessToken, generateRefreshToken, hashRefreshToken } from "../../utils/jwt.util.js";
import { normalizePakistaniMobile } from "../../utils/phone.js";
import { clearPhoneVerified, consumeOtp, isPhoneVerified, issueOtp, markPhoneVerified, throttleWithoutSending } from "./otp.service.js";

/** Texts a sign-up code; refused when the phone already has an account. */
const sendSignUpOtp = async (phoneNumber: string) => {
    const existingUser = await authRepository.findByPhoneNumber(phoneNumber);
    if (existingUser) {
        throw new Error("Phone number already registered");
    }
    await issueOtp(phoneNumber, "signup");
};

const verifySignUpOtp = async (phoneNumber: string, otp: string) => {
    await consumeOtp(phoneNumber, "signup", otp);
    await markPhoneVerified(phoneNumber, "signup");
};

const signUp = async (input: SignUpInput, userAgent?: string, ipAddress?: string) => {
    if (!(await isPhoneVerified(input.phoneNumber, "signup"))) {
        throw new Error("Phone number is not verified");
    }

    const user = await authRepository.findByPhoneNumber(input.phoneNumber);
    if (user) {
        throw new Error("user already registered");
    }
    // We assume input.passwordHash contains the raw password string.

    const hashedPassword = await hashPassword(input.password);
    const data = { ...input, password: hashedPassword }
    const newUser = await authRepository.signUp(data);

    await clearPhoneVerified(input.phoneNumber, "signup");

    // Sign the new user straight in, exactly as a login would.
    return issueSession(newUser, userAgent, ipAddress);
};

type AuthUser = NonNullable<Awaited<ReturnType<typeof authRepository.findByPhoneNumber>>>;

/** Creates a refresh-token session and returns the tokens plus the user without its password hash. */
const issueSession = async (user: AuthUser, userAgent?: string, ipAddress?: string) => {
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    const sessionData: CreateSessionInput = {
        userId: user.id,
        refreshTokenHash,
        expiresAt,
        ...(userAgent !== undefined && { userAgent }),
        ...(ipAddress !== undefined && { ipAddress }),
    };
    const session = await authRepository.createSession(sessionData);
    const accessToken = generateAccessToken(user.id, session.id, "user");

    const { passwordHash: _, ...userWithoutPassword } = user;
    return { user: userWithoutPassword, accessToken, refreshToken };
};

/**
 * Finds the account for a sign-in identifier: a phone number in any common spelling
 * (03001234567, +92 300 1234567, ...) or a username (with or without a leading "@").
 */
const findByIdentifier = async (identifier: string) => {
    const phoneNumber = normalizePakistaniMobile(identifier);
    if (phoneNumber) {
        return authRepository.findByPhoneNumber(phoneNumber);
    }
    return authRepository.findByUserName(identifier.replace(/^@/, ""));
};

const login = async (identifier: string, passwordString: string, userAgent?: string, ipAddress?: string) => {
    const user = await findByIdentifier(identifier);
    if (!user) {
        throw new Error("Invalid credentials");
    }

    const isPasswordValid = await comparePassword(passwordString, user.passwordHash);
    if (!isPasswordValid) {
        throw new Error("Invalid credentials");
    }

    return issueSession(user, userAgent, ipAddress);
};

/**
 * Texts a reset code when the phone has an account. Unknown numbers get the same response
 * and no SMS, so the endpoint cannot be used to find out who is registered.
 */
const requestPasswordReset = async (phoneNumber: string) => {
    const user = await authRepository.findByPhoneNumber(phoneNumber);
    if (!user) {
        await throttleWithoutSending(phoneNumber, "reset");
        return;
    }
    await issueOtp(phoneNumber, "reset");
};

/** Sets a new password after checking the reset code, and signs the account out everywhere. */
const resetPassword = async (phoneNumber: string, otp: string, newPassword: string) => {
    await consumeOtp(phoneNumber, "reset", otp);

    const user = await authRepository.findByPhoneNumber(phoneNumber);
    if (!user) {
        throw new Error("OTP expired or not requested");
    }

    await authRepository.updatePassword(user.id, await hashPassword(newPassword));
    await authRepository.revokeAllUserSessions(user.id);
};

/** How long a replaced refresh token is still accepted, for requests that were already in flight when it was rotated. */
const REFRESH_GRACE_MS = 2 * 60 * 1000;

/**
 * Exchanges a refresh token for a new access token and rotates the refresh token. `refreshToken` is null when the
 * caller presented a token that had just been replaced (two requests raced): it then only gets an access token and
 * keeps the newer refresh cookie it already has, so concurrent tabs or retries never sign each other out.
 */
const refresh = async (refreshToken: string, userAgent?: string, ipAddress?: string): Promise<{ accessToken: string; refreshToken: string | null }> => {
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const session = await authRepository.findSessionByHash(refreshTokenHash);

    if (!session) {
        const rotated = await authRepository.findSessionByPreviousHash(refreshTokenHash);
        const withinGrace = rotated?.rotatedAt && Date.now() - rotated.rotatedAt.getTime() < REFRESH_GRACE_MS;
        if (rotated && withinGrace && !rotated.revokedAt && rotated.expiresAt > new Date()) {
            return { accessToken: generateAccessToken(rotated.userId, rotated.id, "user"), refreshToken: null };
        }
        throw new Error("Invalid or expired refresh token");
    }
    if (session.revokedAt || session.expiresAt < new Date()) {
        throw new Error("Invalid or expired refresh token");
    }

    // Rotate in place rather than creating a new session every 15 minutes
    const newRefreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    const updatedSession = await authRepository.updateSession(session.id, {
        refreshTokenHash: hashRefreshToken(newRefreshToken),
        previousRefreshTokenHash: refreshTokenHash,
        rotatedAt: new Date(),
        expiresAt,
        lastUsedAt: new Date(),
        ...(userAgent !== undefined && { userAgent }),
        ...(ipAddress !== undefined && { ipAddress }),
    });
    const accessToken = generateAccessToken(session.userId, updatedSession.id, "user");

    return { accessToken, refreshToken: newRefreshToken };
};

const logout = async (refreshToken: string) => {
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const session = await authRepository.findSessionByHash(refreshTokenHash);

    if (session && !session.revokedAt) {
        await authRepository.revokeSession(session.id);
    }
};

const logoutAll = async (userId: string) => {
    await authRepository.revokeAllUserSessions(userId);
};

const getActiveSessions = async (userId: string) => {
    return authRepository.findActiveSessionsByUserId(userId);
};

const revokeSpecificSession = async (sessionId: string, userId: string) => {
    // We don't have a findSessionById, but we can verify it belongs to user if we fetch active sessions
    const sessions = await authRepository.findActiveSessionsByUserId(userId);
    const sessionToRevoke = sessions.find(s => s.id === sessionId);
    if (!sessionToRevoke) {
        throw new Error("Session not found or already revoked");
    }
    await authRepository.revokeSession(sessionId);
};

const getMe = async (userId: string) => {
    const user = await authRepository.findById(userId);
    if (!user) {
        throw new Error("User not found");
    }
    const { passwordHash: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
};

const updatePassword = async (userId: string, oldPasswordString: string, newPasswordString: string) => {
    const user = await authRepository.findById(userId);
    if (!user) {
        throw new Error("User not found");
    }

    const isPasswordValid = await comparePassword(oldPasswordString, user.passwordHash);
    if (!isPasswordValid) {
        throw new Error("Invalid current password");
    }

    const hashedNewPassword = await hashPassword(newPasswordString);
    await authRepository.updatePassword(userId, hashedNewPassword);

    // Revoke all sessions so the user has to login again with the new password
    await authRepository.revokeAllUserSessions(userId);
};

const updateProfile = async (userId: string, data: { displayName?: string; phoneNumber?: string }) => {
    const user = await authRepository.findById(userId);
    if (!user) {
        throw new Error("User not found");
    }

    const updatedUser = await authRepository.updateProfile(userId, data);
    const { passwordHash: _, ...userWithoutPassword } = updatedUser;
    return userWithoutPassword;
};

export default {
    signUp,
    login,
    refresh,
    logout,
    logoutAll,
    getMe,
    updatePassword,
    getActiveSessions,
    revokeSpecificSession,
    updateProfile,
    sendSignUpOtp,
    verifySignUpOtp,
    requestPasswordReset,
    resetPassword,
};