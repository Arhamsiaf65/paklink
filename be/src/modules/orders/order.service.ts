import type Stripe from "stripe";
import orderRepository from "./order.repository.js";
import { AppError } from "../../utils/AppError.js";
import { stripe, isStripeConfigured } from "../../lib/stripe.js";
import type { StickerPlan, StickerDesign, PaymentMethod } from "../../generated/prisma/client.js";
import { CURRENCY, STICKER_BUNDLES, STICKER_PRICES, toMinorUnits, type StickerBundle } from "../../config/pricing.js";

/** What an order line actually buys: a single plan, or a bundle with its own fixed price. */
const priceOrder = (plan: StickerPlan | StickerBundle, quantity: number) => {
    if (plan in STICKER_BUNDLES) {
        const bundle = STICKER_BUNDLES[plan as StickerBundle];
        return { plan: bundle.plan, quantity: bundle.quantity, totalAmount: bundle.price };
    }
    const stickerPlan = plan as StickerPlan;
    return { plan: stickerPlan, quantity, totalAmount: STICKER_PRICES[stickerPlan] * quantity };
};

const createOrder = async (
    userId: string,
    requestedPlan: StickerPlan | StickerBundle,
    requestedQuantity: number,
    deliveryAddress: string,
    paymentMethod: PaymentMethod,
    design: StickerDesign,
) => {
    if (requestedQuantity < 1) {
        throw new AppError("Invalid plan or quantity", 400);
    }
    if (paymentMethod === "STRIPE" && !isStripeConfigured()) {
        throw new AppError("Card payments are not available right now. Please choose Cash on Delivery.", 503);
    }

    const { plan, quantity, totalAmount } = priceOrder(requestedPlan, requestedQuantity);

    const order = await orderRepository.createOrder({
        userId,
        plan,
        quantity,
        totalAmount,
        deliveryAddress,
        paymentMethod,
        design,
    });

    if (paymentMethod !== "STRIPE") {
        // Cash on delivery: no client secret. Its stickers already exist for the admin to print; the customer sees them once the cash is collected.
        return { order, clientSecret: "" };
    }

    const paymentIntent = await stripe.paymentIntents.create({
        amount: toMinorUnits(totalAmount),
        currency: CURRENCY,
        payment_method_types: ["card"],
        metadata: { orderId: order.id, userId },
    });
    const orderWithIntent = await orderRepository.setPaymentIntent(order.id, paymentIntent.id);

    return { order: orderWithIntent, clientSecret: paymentIntent.client_secret ?? "" };
};

/**
 * Called by the client after Stripe Elements reports success. The client is never
 * trusted: the PaymentIntent is fetched from Stripe and must have succeeded for this
 * exact order and amount before the order is marked PAID and stickers are issued.
 */
const confirmPayment = async (orderId: string, userId: string) => {
    const order = await orderRepository.getOrderById(orderId);

    if (!order) {
        throw new AppError("Order not found", 404);
    }
    if (order.userId !== userId) {
        throw new AppError("Unauthorized", 403);
    }
    if (order.paymentMethod !== "STRIPE" || !order.stripePaymentIntentId) {
        throw new AppError("Cash on delivery orders are confirmed when they are paid on delivery", 400);
    }
    if (order.status !== "PENDING") {
        return { message: "Order already paid", order };
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(order.stripePaymentIntentId);
    return fulfillPaidOrder(paymentIntent);
};

/**
 * Shared by the client confirm call and the Stripe webhook. Verifies the PaymentIntent
 * against its order, then marks it PAID and issues stickers exactly once.
 */
const fulfillPaidOrder = async (paymentIntent: Stripe.PaymentIntent) => {
    const orderId = paymentIntent.metadata.orderId;
    const order = orderId ? await orderRepository.getOrderById(orderId) : null;
    if (!order) {
        throw new AppError("Order not found for this payment", 404);
    }

    if (order.stripePaymentIntentId !== paymentIntent.id || paymentIntent.amount !== toMinorUnits(order.totalAmount)) {
        throw new AppError("Payment does not match this order", 400);
    }
    if (paymentIntent.status !== "succeeded") {
        throw new AppError(`Payment has not completed (status: ${paymentIntent.status})`, 402);
    }

    const { order: paidOrder, provisioned } = await orderRepository.markPaidAndProvisionStickers(order.id);

    return {
        order: paidOrder,
        message: provisioned ? "Payment confirmed, stickers generated." : "Order already paid",
    };
};

/**
 * Cash-on-delivery orders have no payment provider to verify against, so platform staff
 * confirm them once the cash is collected. Stickers are issued exactly once, as for cards.
 */
const confirmCashOnDeliveryOrder = async (orderId: string) => {
    const order = await orderRepository.getOrderById(orderId);
    if (!order) {
        throw new AppError("Order not found", 404);
    }
    if (order.paymentMethod !== "COD") {
        throw new AppError("Only cash-on-delivery orders are confirmed manually", 400);
    }

    const { order: paidOrder, provisioned } = await orderRepository.markPaidAndProvisionStickers(order.id);
    if (!provisioned) {
        throw new AppError(`Order is already ${paidOrder.status.toLowerCase()}`, 409);
    }
    return paidOrder;
};

/**
 * The customer withdraws an order that has not been paid and not been printed yet. Its unissued stickers are
 * removed, and an open card payment is cancelled so the customer cannot be charged for it afterwards.
 */
const cancelOrder = async (orderId: string, userId: string) => {
    const order = await orderRepository.getOrderById(orderId);
    if (!order) throw new AppError("Order not found", 404);
    if (order.userId !== userId) throw new AppError("Unauthorized", 403);
    if (order.status !== "PENDING" || order.fulfilment !== "NEW") {
        throw new AppError(order.status === "CANCELLED" ? "This order is already cancelled" : "This order can no longer be cancelled; it is paid or already being prepared", 409);
    }

    if (order.paymentMethod === "STRIPE" && order.stripePaymentIntentId && isStripeConfigured()) {
        await stripe.paymentIntents.cancel(order.stripePaymentIntentId).catch((error) => {
            // An intent that already succeeded or was cancelled cannot be cancelled again; the order check above decides.
            console.warn("[orders] could not cancel the payment intent", error?.message ?? error);
        });
    }
    const cancelled = await orderRepository.cancelPendingOrder(order.id);
    if (!cancelled) throw new AppError("This order can no longer be cancelled", 409);
    return cancelled;
};

const getUserOrders = async (userId: string) => {
    return orderRepository.getOrdersByUserId(userId);
};

export default {
    createOrder,
    confirmPayment,
    fulfillPaidOrder,
    confirmCashOnDeliveryOrder,
    cancelOrder,
    getUserOrders,
};
