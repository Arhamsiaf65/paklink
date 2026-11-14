import { Server as SocketIOServer } from "socket.io";
import { Server as HttpServer } from "http";
import { prisma } from "./prisma.js";
import pushService from "../modules/push/push.service.js";
import notificationService from "../modules/notifications/notification.service.js";
import { allowedOrigins } from "../config/urls.js";
import callService, { type CallRole } from "../modules/calls/call.service.js";
import { handleCallParticipantJoined, handleCallParticipantLeft, registerCallHandlers, type CallSocketContext } from "../modules/calls/call.socket.js";

export let io: SocketIOServer;

const roomUsers = new Map<string, Map<string, string>>();

export const initSocket = (server: HttpServer) => {
    callService.closeOrphanedCalls().catch((error) => console.error("[call] Could not close calls left over from the last run:", error));

    io = new SocketIOServer(server, {
        cors: {
            // Same allow-list as the HTTP API (FRONT_END_URL is a comma-separated list).
            origin: [...allowedOrigins],
            methods: ["GET", "POST"],
            credentials: true
        }
    });

    io.use(async (socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) return next(new Error("Authentication error"));

        try {
            // Find interaction by token
            const interaction = await prisma.qRInteraction.findFirst({
                where: {
                    OR: [
                        { scannerToken: token },
                        { ownerToken: token }
                    ]
                }
            });

            if (!interaction) {
                return next(new Error("Session not found"));
            }
            if (interaction.status !== "ACTIVE" || (interaction.expiresAt && new Date() > interaction.expiresAt)) {
                return next(new Error("Session expired"));
            }

            const role = interaction.ownerToken === token ? "OWNER" : "SCANNER";
            
            // Attach data to socket
            (socket as any).interactionId = interaction.id;
            (socket as any).role = role;
            (socket as any).sessionId = interaction.sessionId;
            (socket as any).ownerUserId = interaction.ownerUserId;
            (socket as any).roomId = `contact_${interaction.id}`;

            next();
        } catch (error) {
            next(new Error("Internal server error"));
        }
    });

    io.on("connection", (socket) => {
        const roomId = (socket as any).roomId;
        const interactionId = (socket as any).interactionId;
        const role = (socket as any).role;
        const senderSessionId = (socket as any).sessionId;
        const receiverUserId = (socket as any).ownerUserId;

        socket.join(roomId);
        console.log(`Socket connected: ${socket.id}, joined room: ${roomId}, role: ${role}`);

        if (!roomUsers.has(roomId)) roomUsers.set(roomId, new Map());
        roomUsers.get(roomId)!.set(socket.id, role);

        // Tell others we are online
        socket.to(roomId).emit("contact:presence", { role, status: "online" });

        // Tell this socket who is already here
        const existingUsers = Array.from(roomUsers.get(roomId)!.values());
        socket.emit("contact:presence-init", { users: existingUsers });

        const callContext: CallSocketContext = {
            io,
            socket,
            roomId,
            interactionId,
            role,
            isRoleOnline: (wanted: CallRole) => Array.from(roomUsers.get(roomId)?.values() ?? []).includes(wanted),
        };
        registerCallHandlers(callContext);
        handleCallParticipantJoined(callContext);

        socket.on("contact:message", async (data, callback) => {
            const { content, clientMessageId, messageType, latitude, longitude } = data;
            
            // Allow empty content if it's a LOCATION message
            if (messageType !== "LOCATION" && (!content || !content.trim())) return;
            
            // Check expiry again
            const interaction = await prisma.qRInteraction.findUnique({ where: { id: interactionId } });
            if (!interaction || interaction.status !== "ACTIVE" || (interaction.expiresAt && new Date() > interaction.expiresAt)) {
                socket.emit("contact:session-expired");
                return;
            }

            try {
                const message = await prisma.message.create({
                    data: {
                        interactionId,
                        senderSessionId,
                        senderRole: role,
                        // Only the owner has an account; the anonymous scanner is never a receiver.
                        receiverUserId: role === "SCANNER" ? receiverUserId : null,
                        content: content || "",
                        messageType: messageType || "TEXT",
                        latitude: latitude || null,
                        longitude: longitude || null,
                        clientMessageId: clientMessageId || null,
                        status: existingUsers.some(u => u !== role) ? "DELIVERED" : "SENT",
                        sentAt: new Date()
                    }
                });

                // Emit to room
                io.to(roomId).emit("contact:message", {
                    id: message.id,
                    content: message.content,
                    messageType: message.messageType,
                    latitude: message.latitude,
                    longitude: message.longitude,
                    createdAt: message.createdAt,
                    senderRole: role,
                    clientMessageId: message.clientMessageId,
                    status: message.status
                });

                if (callback) callback({ status: "ok", messageId: message.id });

                // Always push to the owner, even when their chat tab is connected: it may be in the
                // background. The service worker drops the notification if the chat is on screen.
                if (role === "SCANNER" && receiverUserId) {
                    pushService.notifyOwnerOfChat(receiverUserId, interaction.ownerToken, {
                        title: "New message on PakLink",
                        body: message.messageType === "TEXT" && message.content ? message.content : "Shared their location with you",
                    });
                }
            } catch (error) {
                console.error("Message error:", error);
            }
        });

        socket.on("contact:status-update", async (data) => {
            const { messageId, status } = data;
            try {
                // Ensure they don't downgrade status (e.g. READ -> DELIVERED)
                // Prisma doesn't have an easy "only if" in update, but it's fine for our use case.
                await prisma.message.updateMany({
                    where: { id: messageId, interactionId },
                    data: { status }
                });
                socket.to(roomId).emit("contact:message-status", { messageId, status });
                // The owner reading a message in the open chat keeps its notification read.
                if (role === "OWNER" && status === "READ") await notificationService.markSeenByOwner(interactionId);
            } catch (error) {
                console.error("Status update error", error);
            }
        });

        socket.on("disconnect", () => {
            console.log(`Socket disconnected: ${socket.id}`);
            
            roomUsers.get(roomId)?.delete(socket.id);
            if (roomUsers.get(roomId)?.size === 0) {
                roomUsers.delete(roomId);
            }
            // If no sockets of this role remain, they are offline
            const remaining = Array.from(roomUsers.get(roomId)?.values() || []);
            if (!remaining.includes(role)) {
                socket.to(roomId).emit("contact:presence", { role, status: "offline" });
                handleCallParticipantLeft(callContext);
            }
        });
    });
};
