import webpush from "web-push";
import { prisma } from "../../lib/prisma.js";

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:admin@parklink.app";

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
} else {
    console.warn("VAPID keys missing — web push notifications are disabled.");
}

export interface PushSubscriptionInput {
    endpoint: string;
    keys: { p256dh: string; auth: string };
}

const getPublicKey = () => VAPID_PUBLIC_KEY || null;

const subscribe = async (userId: string, subscription: PushSubscriptionInput) => {
    await prisma.pushSubscription.upsert({
        where: { endpoint: subscription.endpoint },
        update: { userId, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
        create: {
            userId,
            endpoint: subscription.endpoint,
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
        },
    });
};

/** Scoped to the caller: one account can never remove another account's device. */
const unsubscribe = async (userId: string, endpoint: string) => {
    await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
};

export interface PushPayload {
    title: string;
    body: string;
    /** Path opened when the notification is clicked. */
    url?: string;
    /** Notifications sharing a tag replace each other instead of stacking. */
    tag?: string;
    /** A live call: shown as a persistent, vibrating "Answer" notification instead of a quiet one. */
    ring?: boolean;
}

/** How a push is delivered. Calls must arrive now or not at all; everything else may wait a little. */
interface DeliveryOptions {
    /** Seconds the push service keeps trying while the phone is off or offline. */
    ttl: number;
    /** "high" wakes a dozing phone at once; "normal" may be batched for minutes. */
    urgency: "high" | "normal";
}

const CALL_DELIVERY: DeliveryOptions = { ttl: 60, urgency: "high" };
const CHAT_DELIVERY: DeliveryOptions = { ttl: 24 * 60 * 60, urgency: "normal" };

/**
 * Best-effort: push failures (expired/revoked subscriptions) are logged and
 * pruned, never thrown — a notification channel should never break the
 * primary action (e.g. sending a chat message) it's attached to.
 */
const sendPushToUser = async (userId: string, payload: PushPayload, delivery: DeliveryOptions = payload.ring ? CALL_DELIVERY : CHAT_DELIVERY) => {
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return;

    const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });

    await Promise.all(
        subscriptions.map(async (sub) => {
            try {
                await webpush.sendNotification(
                    { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
                    JSON.stringify(payload),
                    { TTL: delivery.ttl, urgency: delivery.urgency }
                );
            } catch (error: any) {
                if (error.statusCode === 404 || error.statusCode === 410) {
                    await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
                } else {
                    console.error(`[push] Failed to notify subscription ${sub.id}:`, error.message || error);
                }
            }
        })
    );
};

/**
 * Notifies an owner about activity in one of their contact chats. All notifications of a chat
 * share a tag and link straight to it; the service worker skips them while that chat is on screen.
 * Fire-and-forget: the caller's primary action never waits on, or fails because of, a push.
 */
const notifyOwnerOfChat = (ownerUserId: string | null, ownerToken: string | null, content: Pick<PushPayload, "title" | "body" | "ring">) => {
    // Interactions without an account-holding owner (or an owner link) have nobody to push to.
    if (!ownerUserId || !ownerToken) return;
    const url = `/contact/o/${ownerToken}`;
    sendPushToUser(ownerUserId, { ...content, url, tag: url }).catch((error) =>
        console.error("[push] chat notification failed:", error),
    );
};

export default {
    getPublicKey,
    subscribe,
    unsubscribe,
    sendPushToUser,
    notifyOwnerOfChat,
};
