import type Stripe from 'stripe';
import { prisma } from '../../lib/prisma.js';
import { stripe } from '../../lib/stripe.js';
import { AppError } from '../../utils/AppError.js';
import { webAppLink } from '../../config/urls.js';
import { resolveEventStatus } from './event.lifecycle.js';
import { CURRENCY, toMinorUnits } from '../../config/pricing.js';

interface CheckoutEvent {
    id: string;
    organizationId: string;
    name: string;
    capacity: number;
    price: number;
    startsAt: Date;
    endsAt: Date;
}


/** Stripe Checkout for an event's registration fee. Redirect URLs are server-built, never client-supplied. */
export const createEventCheckoutSession = async (event: CheckoutEvent) => {
    const durationHours = (event.endsAt.getTime() - event.startsAt.getTime()) / 36e5;

    return stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
            {
                price_data: {
                    currency: CURRENCY,
                    product_data: {
                        name: `Event Registration: ${event.name}`,
                        description: `Capacity: ${event.capacity} vehicles. Duration: ${durationHours.toFixed(1)} hours.`,
                    },
                    unit_amount: toMinorUnits(event.price),
                },
                quantity: 1,
            },
        ],
        mode: 'payment',
        // Stripe substitutes {CHECKOUT_SESSION_ID}; the event page sends it back to /payment/confirm.
        success_url: webAppLink(`/dashboard/events/${event.id}?checkout=success&session_id={CHECKOUT_SESSION_ID}`),
        cancel_url: webAppLink('/dashboard/events?checkout=cancelled'),
        metadata: {
            eventId: event.id,
            organizationId: event.organizationId,
        },
    });
};

/**
 * Marks an event paid and moves it into the clock-driven lifecycle. Idempotent: replays of
 * the same payment (webhook retries, a confirm after the webhook) change nothing.
 * Only DRAFT events are promoted, so a payment can never revive a CANCELLED event.
 */
export const markEventPaid = async (eventId: string) => {
    const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { status: true, paymentStatus: true, startsAt: true, endsAt: true },
    });
    if (!event) {
        throw new AppError('Event not found', 404);
    }
    if (event.paymentStatus === 'PAID') {
        return { alreadyPaid: true };
    }

    await prisma.event.updateMany({
        where: { id: eventId, paymentStatus: { not: 'PAID' } },
        data: {
            paymentStatus: 'PAID',
            ...(event.status === 'DRAFT' && {
                status: resolveEventStatus({ status: 'UPCOMING', startsAt: event.startsAt, endsAt: event.endsAt }),
            }),
        },
    });
    return { alreadyPaid: false };
};

/**
 * Checks a completed Checkout Session against the event it claims to pay for.
 * Throws if it belongs to another event, has the wrong amount, or is not paid yet.
 */
export const assertCheckoutPaysForEvent = async (session: Stripe.Checkout.Session, eventId: string) => {
    if (session.metadata?.eventId !== eventId) {
        throw new AppError('This payment does not belong to this event', 400);
    }

    const event = await prisma.event.findUnique({ where: { id: eventId }, select: { price: true } });
    if (!event) {
        throw new AppError('Event not found', 404);
    }
    if (session.amount_total !== toMinorUnits(event.price)) {
        throw new AppError('Payment amount does not match the event price', 400);
    }
    if (session.payment_status !== 'paid') {
        throw new AppError(`Payment has not completed (status: ${session.payment_status})`, 402);
    }
};

/**
 * Called by the web app when Stripe redirects the organizer back. The client is never
 * trusted: the session is fetched from Stripe and verified before the event is marked paid.
 */
export const confirmEventCheckout = async (eventId: string, sessionId: string) => {
    let session: Stripe.Checkout.Session;
    try {
        session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch (error) {
        // A bad id is the caller's fault; anything else (network, auth) is ours and stays a 500.
        if ((error as { code?: string }).code === 'resource_missing') {
            throw new AppError('Payment session not found', 400);
        }
        throw error;
    }

    await assertCheckoutPaysForEvent(session, eventId);
    return markEventPaid(eventId);
};
