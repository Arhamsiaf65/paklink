import type { User } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { type CreateSessionInput, type SignUpInput, type UpdateSessionInput } from "./auth.types.js";

const signUp = async (
    input: SignUpInput
): Promise<User> => {
    const { password: _, ...data } = input;
    const user = await prisma.user.create({
        data: {
            ...data, passwordHash: input.password
        }
    });

    return user;
};

const findByPhoneNumber = async (phoneNumber: string): Promise<User | null> => {
    return prisma.user.findUnique({
        where: { phoneNumber },
    });
};

/** Usernames are matched without regard to case, so "AliRaza7818" finds "aliraza7818". */
const findByUserName = async (userName: string): Promise<User | null> => {
    return prisma.user.findFirst({
        where: { userName: { equals: userName, mode: "insensitive" } },
    });
};

const isUserNameTaken = async (userName: string): Promise<boolean> => {
    const user = await prisma.user.findUnique({ where: { userName }, select: { id: true } });
    return user !== null;
};

const findById = async (id: string): Promise<User | null> => {
    return prisma.user.findUnique({
        where: { id },
    });
};

const updatePassword = async (id: string, passwordHash: string) => {
    return prisma.user.update({
        where: { id },
        data: { passwordHash },
    });
};

const updateProfile = async (id: string, data: { displayName?: string; phoneNumber?: string }) => {
    return prisma.user.update({
        where: { id },
        data,
    });
};

const createSession = async (data: CreateSessionInput) => {
    return prisma.$transaction(async (tx) => {
        // Find active sessions for this user
        const activeSessions = await tx.authSession.findMany({
            where: {
                userId: data.userId,
                revokedAt: null,
                expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: 'asc' },
        });

        // If user already has 3 or more active sessions, revoke the oldest ones
        // We leave 2 active sessions so the newly created one brings the total to 3
        if (activeSessions.length >= 3) {
            const sessionsToRevoke = activeSessions.slice(0, activeSessions.length - 2);
            for (const session of sessionsToRevoke) {
                await tx.authSession.update({
                    where: { id: session.id },
                    data: { revokedAt: new Date() },
                });
            }
        }

        // Create the new session
        return tx.authSession.create({
            data,
        });
    });
};

const findSessionByHash = async (refreshTokenHash: string) => {
    return prisma.authSession.findUnique({
        where: { refreshTokenHash },
        include: { user: true },
    });
};

const revokeSession = async (id: string) => {
    return prisma.authSession.update({
        where: { id },
        data: { revokedAt: new Date() },
    });
};

const updateSession = async (id: string, data: UpdateSessionInput) => {
    return prisma.authSession.update({
        where: { id },
        data,
    });
};

const updateLastUsedSession = async (id: string) => {
    return prisma.authSession.update({
        where: { id },
        data: { lastUsedAt: new Date() },
    });
};

const revokeAllUserSessions = async (userId: string) => {
    return prisma.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
    });
};

const findActiveSessionsByUserId = async (userId: string) => {
    return prisma.authSession.findMany({
        where: {
            userId,
            revokedAt: null,
            expiresAt: { gt: new Date() },
        },
        select: {
            id: true,
            createdAt: true,
            lastUsedAt: true,
            userAgent: true,
            ipAddress: true,
        },
        orderBy: { lastUsedAt: 'desc' },
    });
};

export default {
    signUp,
    findByPhoneNumber,
    findByUserName,
    isUserNameTaken,
    findById,
    updatePassword,
    createSession,
    findSessionByHash,
    revokeSession,
    updateSession,
    revokeAllUserSessions,
    updateLastUsedSession,
    findActiveSessionsByUserId,
    updateProfile,
};