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

const MAX_ACTIVE_SESSIONS = 5;

const createSession = async (data: CreateSessionInput) => {
    return prisma.$transaction(async (tx) => {
        // Least recently used first: a session counts as used when it is created and every time it is refreshed.
        const activeSessions = await tx.authSession.findMany({
            where: {
                userId: data.userId,
                revokedAt: null,
                expiresAt: { gt: new Date() },
            },
            orderBy: [{ lastUsedAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
            select: { id: true },
        });

        // Keep at most MAX_ACTIVE_SESSIONS devices signed in. The ones signed out are those idle the longest, so a
        // device in daily use is never pushed out by new sign-ins elsewhere (shared demo accounts showed exactly that).
        const excess = activeSessions.length - (MAX_ACTIVE_SESSIONS - 1);
        if (excess > 0) {
            await tx.authSession.updateMany({
                where: { id: { in: activeSessions.slice(0, excess).map((session) => session.id) } },
                data: { revokedAt: new Date() },
            });
        }

        return tx.authSession.create({
            data: { ...data, lastUsedAt: new Date() },
        });
    });
};

const findSessionByHash = async (refreshTokenHash: string) => {
    return prisma.authSession.findUnique({
        where: { refreshTokenHash },
        include: { user: true },
    });
};

/** The session whose refresh token was replaced by this one; see `previousRefreshTokenHash` in the schema. */
const findSessionByPreviousHash = async (previousRefreshTokenHash: string) => {
    return prisma.authSession.findFirst({ where: { previousRefreshTokenHash } });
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
    findSessionByPreviousHash,
    revokeSession,
    updateSession,
    revokeAllUserSessions,
    updateLastUsedSession,
    findActiveSessionsByUserId,
    updateProfile,
};