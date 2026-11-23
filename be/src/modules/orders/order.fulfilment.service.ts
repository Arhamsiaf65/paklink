import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { smsWorker } from "../sms/sms.service.js";
import orderRepository from "./order.repository.js";

export interface DispatchDetails {
    courier: string;
    trackingNumber: string;
}

const orderReference = (orderId: string) => orderId.slice(0, 8).toUpperCase();

const loadOrder = async (orderId: string) => {
    const order = await orderRepository.getOrderById(orderId);
    if (!order) throw new AppError("Order not found", 404);
    return order;
};

/**
 * Cash orders are printed and sent before any cash is collected; card orders only once paid.
 * An unpaid card order has no stickers yet, so there is nothing to print.
 */
const isPrintable = (order: { paymentMethod: string; status: string }) => order.paymentMethod === "COD" || order.status !== "PENDING";

/** The admin has printed the batch and is packing it. Idempotent: printing again changes nothing. */
const markPrinted = async (orderId: string) => {
    const order = await loadOrder(orderId);
    if (!isPrintable(order)) throw new AppError("This order is not paid yet, so there is nothing to print", 409);
    if (order.fulfilment !== "NEW") return order;
    return prisma.order.update({ where: { id: order.id }, data: { fulfilment: "PRINTED", printedAt: new Date() } });
};

/** The parcel is with a courier. The customer is texted the tracking details and sees them on their order. */
const dispatch = async (orderId: string, details: DispatchDetails) => {
    const order = await loadOrder(orderId);
    if (order.fulfilment !== "PRINTED") {
        throw new AppError(order.fulfilment === "NEW" ? "Print the stickers before dispatching" : `This order is already ${order.fulfilment.toLowerCase()}`, 409);
    }

    const dispatched = await prisma.order.update({
        where: { id: order.id },
        data: { fulfilment: "DISPATCHED", dispatchedAt: new Date(), courier: details.courier, trackingNumber: details.trackingNumber },
        include: { user: { select: { phoneNumber: true } } },
    });
    if (dispatched.user.phoneNumber) {
        smsWorker.enqueue({
            phoneNumber: dispatched.user.phoneNumber,
            message: `PakLink: your stickers (order #${orderReference(order.id)}) are on the way with ${details.courier}. Tracking number: ${details.trackingNumber}.`,
        });
    }
    const { user: _user, ...order_ } = dispatched;
    return order_;
};

/** The parcel reached the customer. A paid order is then complete; a cash order stays open until the cash is confirmed. */
const markDelivered = async (orderId: string) => {
    const order = await loadOrder(orderId);
    if (order.fulfilment !== "DISPATCHED") {
        throw new AppError(order.fulfilment === "DELIVERED" ? "This order is already delivered" : "Dispatch the order before marking it delivered", 409);
    }
    const settled = order.status === "PAID" || order.status === "PROCESSING";
    return prisma.order.update({
        where: { id: order.id },
        data: { fulfilment: "DELIVERED", deliveredAt: new Date(), ...(settled ? { status: "COMPLETED" } : {}) },
    });
};

export default { markPrinted, dispatch, markDelivered };
