import type { Server as SocketIOServer, Socket } from "socket.io";
import callService, { RING_SECONDS, callEvent, type CallRole } from "./call.service.js";

/**
 * Socket signalling for voice calls. Call state lives in the database (call.service); this
 * layer relays WebRTC signals and owns the two timers a call needs: the ring timeout and the
 * grace period that lets a participant whose network dropped come back before the call ends.
 */
const RECONNECT_GRACE_MS = 15_000;

const ringTimers = new Map<string, NodeJS.Timeout>();
/** While a call rings, the owner's phone is nudged again every few seconds (see startRingNudges). */
const ringNudges = new Map<string, NodeJS.Timeout>();
const RING_NUDGE_INTERVAL_MS = 6_000;
const reconnectTimers = new Map<string, NodeJS.Timeout>();

const reconnectKey = (interactionId: string, role: CallRole) => `${interactionId}:${role}`;

/** Ends the ringing of a call: the timeout and the repeated pushes. */
const stopRinging = (interactionId: string) => {
    clearTimer(ringTimers, interactionId);
    clearTimer(ringNudges, interactionId);
};

/**
 * A web push can only chime once, so a ringing call is re-sent every few seconds until it is answered, declined,
 * cancelled or missed. Each push replaces the last one (same tag) and buzzes the phone again: the closest a web app
 * gets to a phone ringing. Only the scanner calls the owner, so only the owner needs nudging.
 */
const startRingNudges = (interactionId: string) => {
    clearTimer(ringNudges, interactionId);
    const nudges = setInterval(() => {
        callService.nudgeOwnerOfRingingCall(interactionId).catch((error) => console.error("[call] ring nudge failed:", error));
    }, RING_NUDGE_INTERVAL_MS);
    ringNudges.set(interactionId, nudges as unknown as NodeJS.Timeout);
};

const clearTimer = (timers: Map<string, NodeJS.Timeout>, key: string) => {
    const timer = timers.get(key);
    if (timer) clearTimeout(timer);
    timers.delete(key);
};

export interface CallSocketContext {
    io: SocketIOServer;
    socket: Socket;
    roomId: string;
    interactionId: string;
    role: CallRole;
    /** Whether at least one socket of that role is connected to this chat. */
    isRoleOnline: (role: CallRole) => boolean;
}

type CallRecord = NonNullable<Awaited<ReturnType<typeof callService.findLive>>>;

/** Writes the call into the chat history and shows it to everyone in the chat. */
const announceCallEvent = async (io: SocketIOServer, roomId: string, call: CallRecord, content: string) => {
    const message = await callService.recordEvent(call, content);
    io.to(roomId).emit("contact:message", {
        id: message.id,
        content: message.content,
        messageType: message.messageType,
        createdAt: message.createdAt,
        senderRole: message.senderRole,
        clientMessageId: null,
        status: message.status,
    });
};

const announceMissedCall = async (io: SocketIOServer, roomId: string, call: CallRecord) => {
    await announceCallEvent(io, roomId, call, callEvent.missed);
    if (call.callerRole === "SCANNER") await callService.notifyOwnerOfMissedCall(call.interactionId);
};

const announceEndedCall = async (io: SocketIOServer, roomId: string, call: CallRecord, reason: string) => {
    io.to(roomId).emit("call:ended", { reason });
    await announceCallEvent(io, roomId, call, callEvent.ended(callService.callDurationSeconds(call)));
};

const secondsLeftToRing = (call: CallRecord): number =>
    Math.max(0, RING_SECONDS - Math.floor((Date.now() - (call.startedAt ?? new Date()).getTime()) / 1000));

/** Logs a failed handler instead of letting it become an unhandled rejection that would take the server down. */
const guarded =
    <Args extends unknown[]>(event: string, handler: (...args: Args) => Promise<void>) =>
    (...args: Args) => {
        handler(...args).catch((error) => console.error(`[call] ${event} failed:`, error));
    };

export const registerCallHandlers = ({ io, socket, roomId, interactionId, role, isRoleOnline }: CallSocketContext) => {
    socket.on(
        "call:initiate",
        guarded("call:initiate", async (_data: unknown, acknowledge?: (result: unknown) => void) => {
            const result = await callService.start(interactionId, role);
            if (!result.ok) {
                acknowledge?.({ status: "refused", reason: result.reason });
                return;
            }

            const peerOnline = isRoleOnline(callService.otherRole(role));
            acknowledge?.({ status: "ringing", ringSeconds: RING_SECONDS, peerOnline });
            socket.to(roomId).emit("call:incoming", { senderRole: role, secondsLeft: RING_SECONDS });

            ringTimers.set(
                interactionId,
                setTimeout(
                    guarded("ring timeout", async () => {
                        ringTimers.delete(interactionId);
                        clearTimer(ringNudges, interactionId);
                        const missed = await callService.expire(interactionId);
                        if (!missed) return;
                        io.to(roomId).emit("call:missed", {});
                        await announceMissedCall(io, roomId, missed);
                    }),
                    RING_SECONDS * 1000,
                ),
            );

            if (role === "SCANNER") {
                await callService.alertOwnerOfIncomingCall(result.call.id, interactionId, peerOnline);
                startRingNudges(interactionId);
            }
        }),
    );

    socket.on(
        "call:accept",
        guarded("call:accept", async () => {
            const call = await callService.accept(interactionId, role);
            if (!call) return;
            stopRinging(interactionId);
            socket.to(roomId).emit("call:accepted", {});
        }),
    );

    socket.on(
        "call:reject",
        guarded("call:reject", async (data?: { reason?: string }) => {
            const call = await callService.reject(interactionId, role);
            if (!call) return;
            stopRinging(interactionId);
            // Every tab of the person who declined stops ringing too.
            io.to(roomId).emit("call:rejected", { reason: data?.reason ?? "user" });
            await announceCallEvent(io, roomId, call, callEvent.declined);
        }),
    );

    socket.on(
        "call:cancel",
        guarded("call:cancel", async () => {
            const call = await callService.cancel(interactionId, role);
            if (!call) return;
            stopRinging(interactionId);
            socket.to(roomId).emit("call:cancelled", {});
            await announceMissedCall(io, roomId, call);
        }),
    );

    socket.on(
        "call:end",
        guarded("call:end", async (data?: { reason?: string }) => {
            const call = await callService.end(interactionId);
            if (!call) return;
            clearTimer(reconnectTimers, reconnectKey(interactionId, "SCANNER"));
            clearTimer(reconnectTimers, reconnectKey(interactionId, "OWNER"));
            await announceEndedCall(io, roomId, call, data?.reason ?? "user");
        }),
    );

    // WebRTC offers, answers and ICE candidates are only relayed; the server never inspects them.
    socket.on("call:signal", (data: unknown) => {
        socket.to(roomId).emit("call:signal", data);
    });
};

/** A participant (re)connected: offer them a call that is still ringing, or resume one in progress. */
export const handleCallParticipantJoined = guarded("participant joined", async ({ socket, roomId, interactionId, role }: CallSocketContext) => {
    clearTimer(reconnectTimers, reconnectKey(interactionId, role));

    const call = await callService.findLive(interactionId);
    if (!call) return;

    if (call.status === "RINGING") {
        if (call.callerRole !== role) socket.emit("call:incoming", { senderRole: call.callerRole, secondsLeft: secondsLeftToRing(call) });
        return;
    }

    // In progress: both ends renegotiate the audio connection over the fresh socket.
    socket.emit("call:resume", { callerRole: call.callerRole });
    socket.to(roomId).emit("call:peer-reconnected", { callerRole: call.callerRole });
});

/**
 * The last socket of a role left the chat. If they are in a call, give them a moment to come
 * back (a network switch reconnects within seconds) before ending or cancelling it for them.
 */
export const handleCallParticipantLeft = guarded("participant left", async ({ io, socket, roomId, interactionId, role, isRoleOnline }: CallSocketContext) => {
    const call = await callService.findLive(interactionId);
    if (!call) return;
    // Someone who is merely being rung can leave; the call keeps ringing for them.
    if (call.status === "RINGING" && call.callerRole !== role) return;

    if (call.status === "ACCEPTED") socket.to(roomId).emit("call:peer-reconnecting", {});

    const key = reconnectKey(interactionId, role);
    clearTimer(reconnectTimers, key);
    reconnectTimers.set(
        key,
        setTimeout(
            guarded("reconnect grace", async () => {
                reconnectTimers.delete(key);
                if (isRoleOnline(role)) return;

                const ended = await callService.end(interactionId);
                if (ended) {
                    await announceEndedCall(io, roomId, ended, "disconnected");
                    return;
                }

                const cancelled = await callService.cancel(interactionId, role);
                if (!cancelled) return;
                stopRinging(interactionId);
                io.to(roomId).emit("call:cancelled", {});
                await announceMissedCall(io, roomId, cancelled);
            }),
            RECONNECT_GRACE_MS,
        ),
    );
});

/** Stops whatever call the chat has, e.g. because the chat itself was just closed. */
export const stopCallsForInteraction = async (io: SocketIOServer, interactionId: string, roomId: string) => {
    stopRinging(interactionId);
    const ended = (await callService.end(interactionId)) ?? (await callService.expire(interactionId));
    if (ended) io.to(roomId).emit("call:ended", { reason: "chat_ended" });
};
