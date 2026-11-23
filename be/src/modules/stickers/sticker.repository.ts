import { prisma } from "../../lib/prisma.js";
import type { StickerStatus } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";

const getStickersByUserId = async (userId: string) => {
    return prisma.sticker.findMany({
        // Stickers of an unpaid order (cash on delivery, not yet collected) belong to the admin's print queue, not the customer.
        where: { userId, OR: [{ orderId: null }, { order: { status: { not: 'PENDING' } } }] },
        include: { asset: true, order: { select: { id: true, status: true, fulfilment: true, courier: true, trackingNumber: true } } },
        orderBy: { purchasedAt: 'desc' },
    });
};

const findById = async (id: string) => {
    return prisma.sticker.findUnique({
        where: { id },
        include: { asset: true, order: { select: { status: true, fulfilment: true } } },
    });
};

const updateStatus = async (id: string, status: StickerStatus) => {
    return prisma.sticker.update({
        where: { id },
        data: {
            status,
            ...(status === 'ACTIVE' ? { activatedAt: new Date() } : {}),
        },
    });
};

const attachToAsset = async (id: string, assetId: string) => {
    return prisma.sticker.update({
        where: { id },
        data: { assetId },
    });
};

/**
 * One vehicle carries one sticker. The check and the update run in one serializable transaction so two
 * simultaneous attaches cannot both pass it.
 */
const attachToAssetIfFree = async (id: string, assetId: string) => {
    try {
        return await prisma.$transaction(
            async (tx) => {
                const existing = await tx.sticker.findFirst({ where: { assetId, id: { not: id } }, select: { code: true } });
                if (existing) {
                    throw new AppError(`This vehicle already has a sticker (${existing.code}). Detach it first to use a different one.`, 409);
                }
                return tx.sticker.update({ where: { id }, data: { assetId } });
            },
            { isolationLevel: "Serializable" },
        );
    } catch (error) {
        if (error instanceof AppError) throw error;
        // A concurrent attach to the same vehicle won the race.
        throw new AppError("This vehicle's sticker was just changed. Please refresh and try again.", 409);
    }
};

const detachFromAsset = async (id: string) => {
    return prisma.sticker.update({
        where: { id },
        data: { assetId: null },
    });
};

export default {
    getStickersByUserId,
    findById,
    updateStatus,
    attachToAsset,
    attachToAssetIfFree,
    detachFromAsset,
};
