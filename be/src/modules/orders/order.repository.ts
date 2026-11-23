import { prisma } from "../../lib/prisma.js";
import { generateStickerCode } from "../stickers/sticker.code.js";
import type { Prisma, StickerPlan, StickerDesign, OrderStatus, PaymentMethod } from "../../generated/prisma/client.js";

interface CreateOrderInput {
    userId: string;
    plan: StickerPlan;
    quantity: number;
    totalAmount: number;
    deliveryAddress: string;
    paymentMethod: PaymentMethod;
    design: StickerDesign;
}

/** One sticker row per unit, so the admin can print the batch. Customers cannot see them until the order is paid. */
const issueStickers = (tx: Prisma.TransactionClient, order: { id: string; userId: string; plan: StickerPlan; quantity: number }) =>
    tx.sticker.createMany({
        data: Array.from({ length: order.quantity }, () => ({
            userId: order.userId,
            orderId: order.id,
            plan: order.plan,
            status: "AVAILABLE" as const,
            code: generateStickerCode(),
        })),
    });

/**
 * Cash-on-delivery stickers are issued with the order: the admin must print and dispatch them before any
 * cash can be collected. Card orders get theirs when the payment is confirmed (see markPaidAndProvisionStickers).
 */
const createOrder = async (input: CreateOrderInput) => {
    return prisma.$transaction(async (tx) => {
        const order = await tx.order.create({
            data: {
                userId: input.userId,
                plan: input.plan,
                quantity: input.quantity,
                totalAmount: input.totalAmount,
                deliveryAddress: input.deliveryAddress,
                paymentMethod: input.paymentMethod,
                design: input.design,
                status: "PENDING" as OrderStatus,
            },
        });
        if (input.paymentMethod === "COD") await issueStickers(tx, order);
        return order;
    });
};

const getOrderById = async (id: string) => {
    return prisma.order.findUnique({
        where: { id },
    });
};

const setPaymentIntent = async (id: string, stripePaymentIntentId: string) => {
    return prisma.order.update({
        where: { id },
        data: { stripePaymentIntentId },
    });
};

/**
 * Moves a PENDING order to PAID and provisions its stickers in one transaction.
 * The conditional update makes concurrent confirmations safe: only the first one
 * flips the status, so stickers can never be issued twice for the same order.
 */
const markPaidAndProvisionStickers = async (id: string) => {
    return prisma.$transaction(async (tx) => {
        const { count } = await tx.order.updateMany({
            where: { id, status: "PENDING" as OrderStatus },
            data: { status: "PAID" as OrderStatus },
        });
        const order = await tx.order.findUniqueOrThrow({ where: { id } });
        if (count === 0) {
            return { order, provisioned: false };
        }

        // Cash orders already have their stickers (issued with the order); older ones may not.
        if ((await tx.sticker.count({ where: { orderId: order.id } })) === 0) {
            await issueStickers(tx, order);
        }
        return { order, provisioned: true };
    });
};

/** PENDING and not yet printed -> CANCELLED, removing the stickers issued for it. Null when it was no longer cancellable. */
const cancelPendingOrder = async (id: string) => {
    return prisma.$transaction(async (tx) => {
        const { count } = await tx.order.updateMany({
            where: { id, status: "PENDING" as OrderStatus, fulfilment: "NEW" },
            data: { status: "CANCELLED" as OrderStatus },
        });
        if (count === 0) return null;
        await tx.sticker.deleteMany({ where: { orderId: id, status: "AVAILABLE", assetId: null } });
        return tx.order.findUniqueOrThrow({ where: { id } });
    });
};

const updateOrderStatus = async (id: string, status: OrderStatus) => {
    return prisma.order.update({
        where: { id },
        data: { status },
    });
};

const getOrdersByUserId = async (userId: string) => {
    return prisma.order.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
    });
};

export default {
    createOrder,
    getOrderById,
    setPaymentIntent,
    markPaidAndProvisionStickers,
    cancelPendingOrder,
    updateOrderStatus,
    getOrdersByUserId,
};
