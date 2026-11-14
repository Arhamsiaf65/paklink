import { prisma } from "../../lib/prisma.js";

const PROFILE_FIELDS = {
    id: true,
    displayName: true,
    userName: true,
    phoneNumber: true,
    createdAt: true,
    quietHoursStart: true,
    quietHoursEnd: true,
} as const;

const findById = async (id: string) => {
    return prisma.user.findUnique({ where: { id }, select: PROFILE_FIELDS });
};

/** Both null turns quiet hours off. */
const updateQuietHours = async (id: string, quietHoursStart: number | null, quietHoursEnd: number | null) => {
    return prisma.user.update({ where: { id }, data: { quietHoursStart, quietHoursEnd }, select: PROFILE_FIELDS });
};

const updateProfile = async (id: string, displayName: string) => {
    return prisma.user.update({
        where: { id },
        data: { displayName },
        select: PROFILE_FIELDS,
    });
};

const getPasswordHash = async (id: string) => {
    const user = await prisma.user.findUnique({
        where: { id },
        select: { passwordHash: true },
    });
    return user?.passwordHash;
};

const updatePassword = async (id: string, passwordHash: string) => {
    return prisma.user.update({
        where: { id },
        data: { passwordHash },
    });
};

const getActivity = async (userId: string) => {
    // Get QR Interactions where the user is the owner
    const interactions = await prisma.qRInteraction.findMany({
        where: { ownerUserId: userId },
        include: {
            sticker: {
                select: { id: true, code: true, asset: { select: { name: true, vehicle: { select: { registrationNumber: true } } } } }
            },
            callSessions: {
                select: { id: true, status: true, callerRole: true, startedAt: true, answeredAt: true, endedAt: true },
                orderBy: { startedAt: 'asc' },
            },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
    });

    return interactions;
};

export default {
    findById,
    updateProfile,
    updateQuietHours,
    getPasswordHash,
    updatePassword,
    getActivity,
};
