import type { Request, Response } from "express";
import type Stripe from "stripe";
import { stripe } from "../../lib/stripe.js";
import { AppError } from "../../utils/AppError.js";
import { assertCheckoutPaysForEvent, markEventPaid } from "../events/event.payment.js";
import orderService from "../orders/order.service.js";

/**
 * Stripe → backend payment notifications. They make fulfilment independent of the
 * payer's browser: an organizer who pays and closes the tab still gets a live event.
 * Every handler is idempotent because Stripe retries deliveries.
 */
const handleEvent = async (event: Stripe.Event) => {
    switch (event.type) {
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded": {
            const session = event.data.object;
            const eventId = session.metadata?.eventId;
            if (!eventId) return "not an event checkout";
            if (session.payment_status !== "paid") return "awaiting async payment";
            await assertCheckoutPaysForEvent(session, eventId);
            await markEventPaid(eventId);
            return "event marked paid";
        }
        case "payment_intent.succeeded": {
            const paymentIntent = event.data.object;
            if (!paymentIntent.metadata.orderId) return "not a sticker order";
            await orderService.fulfillPaidOrder(paymentIntent);
            return "order fulfilled";
        }
        default:
            return "unhandled event type";
    }
};

export const handleStripeWebhook = async (req: Request, res: Response) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
        console.error("[stripe-webhook] STRIPE_WEBHOOK_SECRET is not set; rejecting delivery");
        res.status(503).json({ error: "Stripe webhooks are not configured" });
        return;
    }

    const signature = req.headers["stripe-signature"];
    if (typeof signature !== "string") {
        res.status(400).json({ error: "Missing Stripe signature" });
        return;
    }

    let event: Stripe.Event;
    try {
        // req.body is the raw Buffer: this route is mounted before express.json().
        event = stripe.webhooks.constructEvent(req.body, signature, secret);
    } catch (error) {
        console.error("[stripe-webhook] signature verification failed:", (error as Error).message);
        res.status(400).json({ error: "Invalid Stripe signature" });
        return;
    }

    try {
        const outcome = await handleEvent(event);
        res.status(200).json({ received: true, outcome });
    } catch (error) {
        // A payload that can never match (wrong amount, unknown order) is acknowledged so Stripe
        // stops retrying, but logged loudly. Anything else (e.g. DB down) returns 500 so Stripe retries.
        if (error instanceof AppError && error.statusCode < 500) {
            console.error(`[stripe-webhook] rejected ${event.type} ${event.id}: ${error.message}`);
            res.status(200).json({ received: true, outcome: "rejected", reason: error.message });
            return;
        }
        throw error;
    }
};
