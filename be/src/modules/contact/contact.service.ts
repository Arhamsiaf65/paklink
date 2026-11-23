import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { smsWorker } from "../sms/sms.service.js";
import crypto from "crypto";
import type { Coordinates } from "../../lib/coordinates.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../../utils/cloudinary.js";
import { io } from "../../lib/socket.js";
import { webAppLink } from "../../config/urls.js";
import pushService from "../push/push.service.js";
import notificationService from "../notifications/notification.service.js";
import callService from "../calls/call.service.js";
import { stopCallsForInteraction } from "../calls/call.socket.js";

const generateSecureToken = () => crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_OPEN_CONVERSATIONS_PER_STICKER = 5;

const initiateContact = async (identifier: string, initialMessage?: string, location?: Coordinates, deviceHash?: string) => {
    // 1. Resolve asset and owner
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

    let asset: any;
    let stickerId: string | undefined;

    if (isUUID) {
        asset = await prisma.asset.findUnique({
            where: { id: identifier },
            include: { user: true, vehicle: true, stickers: true },
        });
        if (asset?.stickers?.length > 0) stickerId = asset.stickers[0].id;
    } else {
        const sticker = await prisma.sticker.findUnique({
            where: { code: identifier },
            include: { asset: { include: { user: true, vehicle: true } } }
        });

        if (sticker && sticker.asset) {
            asset = sticker.asset;
            stickerId = sticker.id;
        } else {
            const vehicle = await prisma.vehicle.findUnique({
                where: { registrationNumber: identifier },
                include: { asset: { include: { user: true } } },
            });
            if (vehicle && vehicle.asset) {
                asset = vehicle.asset;
                (asset as any).vehicle = vehicle;
                const assetStickers = await prisma.sticker.findMany({ where: { assetId: asset.id } });
                if (assetStickers.length > 0) stickerId = assetStickers[0]!.id;
            }
        }
    }

    if (!asset || !stickerId) {
        throw new AppError("Asset or Sticker not found", 404);
    }

    if (!asset.allowMessages) {
        throw new AppError("Owner has disabled anonymous messages", 403);
    }

    const ownerPhone = asset.user.phoneNumber;
    if (!ownerPhone) {
        throw new AppError("Owner does not have a registered phone number", 400);
    }

    // A person the owner blocked stays blocked from this browser: a new scan must not reopen the chat.
    if (deviceHash) {
        const blocked = await prisma.blockedSession.findFirst({
            where: { ownerUserId: asset.userId, session: { deviceHash } },
            select: { id: true },
        });
        if (blocked) {
            throw new AppError("This owner is not accepting messages from this device.", 403);
        }
    }

    // Every scan is its own private conversation with its own tokens. Handing an existing chat's token to
    // the next scanner would let strangers read each other's messages, so it is never done. To stop one
    // sticker from flooding its owner, only a few conversations may be open at once.
    const openConversations = await prisma.qRInteraction.count({
        where: { stickerId, status: "ACTIVE", expiresAt: { gt: new Date() } }
    });
    if (openConversations >= MAX_OPEN_CONVERSATIONS_PER_STICKER) {
        throw new AppError("Several people are already contacting this owner. Please try again in a few minutes.", 429);
    }

    // 2. Generate secure tokens
    const scannerToken = generateSecureToken();
    const ownerToken = generateSecureToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    // 3. Create AnonymousSession for the scanner
    const anonymousSession = await prisma.anonymousSession.create({
        data: {
            tokenHash: crypto.createHash('sha256').update(scannerToken).digest('hex'),
            ...(deviceHash ? { deviceHash } : {}),
        }
    });

    // 4. Create QRInteraction
    const interaction = await prisma.qRInteraction.create({
        data: {
            stickerId,
            sessionId: anonymousSession.id,
            ownerUserId: asset.userId,
            type: "MESSAGE",
            status: "ACTIVE",
            expiresAt,
            scannerToken,
            ownerToken
        }
    });

    // 4.5. Create initial custom message if provided
    if (initialMessage && initialMessage.trim()) {
        await prisma.message.create({
            data: {
                interactionId: interaction.id,
                senderSessionId: anonymousSession.id,
                senderRole: "SCANNER",
                receiverUserId: asset.userId,
                content: initialMessage,
                status: "SENT",
                sentAt: new Date(),
                messageType: "TEXT",
            }
        });
    }

    // 4.6. The scanner's position, when they allowed it, opens the chat as a map link the owner can tap
    if (location) {
        await prisma.message.create({
            data: {
                interactionId: interaction.id,
                senderSessionId: anonymousSession.id,
                senderRole: "SCANNER",
                receiverUserId: asset.userId,
                content: "",
                status: "SENT",
                sentAt: new Date(),
                messageType: "LOCATION",
                latitude: location.latitude,
                longitude: location.longitude,
            }
        });
    }

    // 5. Send SMS to Owner
    const ownerLink = webAppLink(`/contact/o/${ownerToken}`);

    const plate = asset.vehicle?.registrationNumber ? `(Plate: ${asset.vehicle.registrationNumber})` : "";
    const smsMessage = `PakLink: Someone needs to contact you regarding your vehicle ${plate}. Open to reply: ${ownerLink}`;

    smsWorker.enqueue({
        phoneNumber: ownerPhone,
        message: smsMessage,
    });

    // 6. Browser push to every device the owner enabled it on, alongside the SMS
    pushService.notifyOwnerOfChat(asset.userId, ownerToken, {
        title: "Someone needs you at your vehicle",
        body: initialMessage?.trim() || `Someone scanned your PakLink sticker ${plate}. Tap to reply.`.replace(/\s+/g, " "),
    });

    return {
        message: "Contact initiated",
        scannerToken
    };
};

interface InteractionVehicle {
    registrationNumber: string;
    make: string | null;
    model: string | null;
}

/**
 * A sticker scan is about the sticker's vehicle; an event incident has no sticker and is
 * about the vehicle registered for the event instead.
 */
const resolveInteractionVehicle = async (interaction: { id: string; stickerId: string | null }): Promise<InteractionVehicle | null> => {
    if (interaction.stickerId) {
        const sticker = await prisma.sticker.findUnique({
            where: { id: interaction.stickerId },
            include: { asset: { include: { vehicle: true } } }
        });
        const vehicle = sticker?.asset?.vehicle;
        return vehicle ? { registrationNumber: vehicle.registrationNumber, make: vehicle.make, model: vehicle.model } : null;
    }

    const incident = await prisma.eventIncident.findUnique({
        where: { interactionId: interaction.id },
        select: { eventVehicle: { select: { plateNumber: true, vehicleCode: true } } }
    });
    if (!incident) return null;
    const { plateNumber, vehicleCode } = incident.eventVehicle;
    return { registrationNumber: plateNumber || vehicleCode || '', make: null, model: null };
};

const getSession = async (token: string, userId?: string) => {
    // Determine if token is scannerToken or ownerToken
    const interaction = await prisma.qRInteraction.findFirst({
        where: {
            OR: [
                { scannerToken: token },
                { ownerToken: token }
            ]
        },
        include: {
            messages: {
                orderBy: { createdAt: 'asc' }
            }
        }
    });

    if (!interaction) {
        throw new AppError("Session not found", 404);
    }

    if (interaction.expiresAt && new Date() > interaction.expiresAt) {
        // Automatically mark EXPIRED if past time
        if (interaction.status === "ACTIVE") {
            await prisma.qRInteraction.update({
                where: { id: interaction.id },
                data: { status: "EXPIRED" }
            });
            interaction.status = "EXPIRED";

            // Cleanup Cloudinary images attached to this session
            const imageMessages = interaction.messages.filter(m => m.messageType === "IMAGE" && m.mediaPublicId);
            for (const img of imageMessages) {
                if (img.mediaPublicId) {
                    await deleteFromCloudinary(img.mediaPublicId).catch(console.error);
                }
            }
        }
    }

    let role: "SCANNER" | "OWNER" = "SCANNER";

    if (interaction.ownerToken === token) {
        role = "OWNER";
        // Optionally verify if the authenticated user matches
        if (userId && userId !== interaction.ownerUserId) {
            throw new AppError("Unauthorized access to owner session", 403);
        }
        // Opening the chat is what reads its notification, however the owner got here (bell, push, SMS link).
        await notificationService.markSeenByOwner(interaction.id);
    }

    return {
        id: interaction.id,
        role,
        status: interaction.status,
        expiresAt: interaction.expiresAt,
        messages: interaction.messages,
        vehicle: await resolveInteractionVehicle(interaction),
        // Owners can always call back; scanners only when the vehicle accepts calls.
        callsAllowed: role === "OWNER" || (await callService.callsAllowedFor(interaction.stickerId))
    };
};

/**
 * The owner blocks the anonymous person in this chat: the chat is closed for good, any call is
 * stopped and the scanner is disconnected. Scanners have no account, so the block applies to
 * this conversation's anonymous session, not to the person across future scans.
 */
const blockScanner = async (ownerToken: string) => {
    const interaction = await prisma.qRInteraction.findUnique({ where: { ownerToken } });
    if (!interaction) throw new AppError("Session not found", 404);
    if (!interaction.ownerUserId) throw new AppError("Only a signed-up owner can block someone", 403);

    await prisma.blockedSession.upsert({
        where: { ownerUserId_sessionId: { ownerUserId: interaction.ownerUserId, sessionId: interaction.sessionId } },
        update: {},
        create: { ownerUserId: interaction.ownerUserId, sessionId: interaction.sessionId },
    });
    await prisma.qRInteraction.update({ where: { id: interaction.id }, data: { status: "CLOSED" } });

    const roomId = `contact_${interaction.id}`;
    await stopCallsForInteraction(io, interaction.id, roomId);
    io.to(roomId).emit("contact:session-expired");
    io.in(roomId).disconnectSockets(true);
};

const uploadImageMessage = async (token: string, file: Express.Multer.File) => {
    // 1. Verify session
    const interaction = await prisma.qRInteraction.findFirst({
        where: {
            OR: [
                { scannerToken: token },
                { ownerToken: token }
            ]
        }
    });

    if (!interaction) throw new AppError("Session not found", 404);
    if (interaction.status !== "ACTIVE" || (interaction.expiresAt && new Date() > interaction.expiresAt)) {
        throw new AppError("Session expired", 403);
    }

    const role = interaction.ownerToken === token ? "OWNER" : "SCANNER";

    // 2. Upload to Cloudinary
    const cloudinaryRes = await uploadToCloudinary(file.buffer);

    // 3. Create DB Message (Atomic with rollback)
    let message;
    try {
        message = await prisma.message.create({
            data: {
                interactionId: interaction.id,
                senderSessionId: interaction.sessionId,
                senderRole: role,
                receiverUserId: role === "SCANNER" ? interaction.ownerUserId : null,
                content: "",
                messageType: "IMAGE",
                mediaUrl: cloudinaryRes.url,
                mediaPublicId: cloudinaryRes.publicId,
                mediaWidth: cloudinaryRes.width,
                mediaHeight: cloudinaryRes.height,
                status: "SENT",
                sentAt: new Date()
            }
        });
    } catch (error) {
        // Rollback Cloudinary if DB save fails
        await deleteFromCloudinary(cloudinaryRes.publicId);
        throw new AppError("Failed to save image message", 500);
    }

    // 4. Emit to Socket.IO room
    const roomId = `contact_${interaction.id}`;
    io.to(roomId).emit("contact:message", {
        id: message.id,
        content: message.content,
        messageType: message.messageType,
        mediaUrl: message.mediaUrl,
        mediaWidth: message.mediaWidth,
        mediaHeight: message.mediaHeight,
        createdAt: message.createdAt,
        senderRole: role
    });

    if (role === "SCANNER") {
        pushService.notifyOwnerOfChat(interaction.ownerUserId, interaction.ownerToken, {
            title: "New message on PakLink",
            body: "Sent you a photo",
        });
    }

    return message;
};

export default {
    initiateContact,
    getSession,
    uploadImageMessage,
    blockScanner
};
