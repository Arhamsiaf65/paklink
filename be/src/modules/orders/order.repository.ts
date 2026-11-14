import { prisma } from "../../lib/prisma.js";
import { generateStickerCode } from "../stickers/sticker.code.js";
import type { StickerPlan, OrderStatus, PaymentMethod } from "../../generated/prisma/client.js";

interface CreateOrderInput {
    userId: string;
    plan: StickerPlan;
    quantity: number;
    totalAmount: number;
    deliveryAddress: string;
    paymentMethod: PaymentMethod;
}

const createOrder = async (input: CreateOrderInput) => {
    return prisma.order.create({
        data: {
            userId: input.userId,
            plan: input.plan,
            quantity: input.quantity,
            totalAmount: input.totalAmount,
            deliveryAddress: input.deliveryAddress,
            paymentMethod: input.paymentMethod,
            status: "PENDING" as OrderStatus,
        },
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

        await tx.sticker.createMany({
            data: Array.from({ length: order.quantity }, () => ({
                userId: order.userId,
                plan: order.plan,
                status: "AVAILABLE" as const,
                code: generateStickerCode(),
            })),
        });
        return { order, provisioned: true };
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
    updateOrderStatus,
    getOrdersByUserId,
};
