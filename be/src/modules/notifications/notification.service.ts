import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import callService from "../calls/call.service.js";

/**
 * An owner's notifications are their recent conversations (sticker scans and event incidents).
 * Nothing is stored separately: read and cleared state live on the interaction itself, and both
 * are compared with the scanner's latest activity, so a new message makes a read notification
 * unread again and brings a cleared one back.
 */
const NOTIFICATION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_NOTIFICATIONS = 30;

export interface OwnerNotification {
    id: string;
    kind: "CHAT" | "EVENT_INCIDENT";
    /** False once the conversation has expired or was closed. */
    active: boolean;
    /** Plate (or event vehicle code) the conversation is about. */
    vehicle: string | null;
    /** The scanner's latest text message, if any. */
    preview: string | null;
    lastActivityAt: Date;
    read: boolean;
    /** Web app path of the owner's side of the conversation. */
    chatPath: string;
}

const recentWindow = (userId: string) => ({
    ownerUserId: userId,
    ownerToken: { not: null },
    createdAt: { gte: new Date(Date.now() - NOTIFICATION_WINDOW_MS) },
});

/** What the bell shows under the title: the scanner's last text, or what happened to their last call. */
const previewOf = (message: { content: string | null; messageType: string } | undefined): string | null => {
    if (!message?.content) return null;
    if (message.messageType === "TEXT") return message.content;
    if (message.messageType === "SYSTEM") return callService.describeCallEvent(message.content);
    return null;
};

const list = async (userId: string): Promise<OwnerNotification[]> => {
    const interactions = await prisma.qRInteraction.findMany({
        where: recentWindow(userId),
        orderBy: { createdAt: "desc" },
        take: MAX_NOTIFICATIONS,
        select: {
            id: true,
            type: true,
            status: true,
            expiresAt: true,
            createdAt: true,
            ownerToken: true,
            ownerReadAt: true,
            ownerClearedAt: true,
            sticker: { select: { asset: { select: { name: true, vehicle: { select: { registrationNumber: true } } } } } },
            eventIncident: { select: { eventVehicle: { select: { plateNumber: true, vehicleCode: true } } } },
            messages: {
                where: { senderRole: "SCANNER" },
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { createdAt: true, content: true, messageType: true },
            },
        },
    });

    const now = Date.now();
    return interactions
        .map((interaction) => {
            const [latestMessage] = interaction.messages;
            const lastActivityAt = latestMessage?.createdAt ?? interaction.createdAt;
            const eventVehicle = interaction.eventIncident?.eventVehicle;
            return {
                cleared: interaction.ownerClearedAt !== null && interaction.ownerClearedAt >= lastActivityAt,
                notification: {
                    id: interaction.id,
                    kind: interaction.type === "EVENT_INCIDENT" ? ("EVENT_INCIDENT" as const) : ("CHAT" as const),
                    active: interaction.status === "ACTIVE" && (interaction.expiresAt === null || interaction.expiresAt.getTime() > now),
                    vehicle:
                        interaction.sticker?.asset?.vehicle?.registrationNumber ??
                        eventVehicle?.plateNumber ??
                        eventVehicle?.vehicleCode ??
                        interaction.sticker?.asset?.name ??
                        null,
                    preview: previewOf(latestMessage),
                    lastActivityAt,
                    read: interaction.ownerReadAt !== null && interaction.ownerReadAt >= lastActivityAt,
                    chatPath: `/contact/o/${interaction.ownerToken}`,
                },
            };
        })
        .filter((entry) => !entry.cleared)
        .map((entry) => entry.notification)
        .sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime());
};

/** Updates a notification of this user only; an unknown id, or one owned by someone else, is a 404. */
const updateOwn = async (userId: string, interactionId: string, data: { ownerReadAt?: Date; ownerClearedAt?: Date }) => {
    const { count } = await prisma.qRInteraction.updateMany({ where: { id: interactionId, ownerUserId: userId }, data });
    if (count === 0) throw new AppError("Notification not found", 404);
};

const markRead = (userId: string, interactionId: string) => updateOwn(userId, interactionId, { ownerReadAt: new Date() });

const markAllRead = async (userId: string) => {
    await prisma.qRInteraction.updateMany({ where: recentWindow(userId), data: { ownerReadAt: new Date() } });
};

const clear = (userId: string, interactionId: string) => {
    const now = new Date();
    return updateOwn(userId, interactionId, { ownerReadAt: now, ownerClearedAt: now });
};

const clearAll = async (userId: string) => {
    const now = new Date();
    await prisma.qRInteraction.updateMany({ where: recentWindow(userId), data: { ownerReadAt: now, ownerClearedAt: now } });
};

/** The owner has the conversation in front of them (opened the chat, or read a message in it). */
const markSeenByOwner = async (interactionId: string) => {
    await prisma.qRInteraction.update({ where: { id: interactionId }, data: { ownerReadAt: new Date() } });
};

export default { list, markRead, markAllRead, clear, clearAll, markSeenByOwner };
