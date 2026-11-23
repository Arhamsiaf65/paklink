import { prisma } from "../../lib/prisma.js";
import type { StickerStatus } from "../../generated/prisma/client.js";

const getStickersByUserId = async (userId: string) => {
    return prisma.sticker.findMany({
        // Stickers of an unpaid order (cash on delivery, not yet collected) belong to the admin's print queue, not the customer.
        where: { userId, OR: [{ orderId: null }, { order: { status: { not: 'PENDING' } } }] },
        include: { asset: true },
        orderBy: { purchasedAt: 'desc' },
    });
};

const findById = async (id: string) => {
    return prisma.sticker.findUnique({
        where: { id },
        include: { asset: true, order: { select: { status: true } } },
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
    detachFromAsset,
};
