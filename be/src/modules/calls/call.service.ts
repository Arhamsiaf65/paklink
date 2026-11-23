import { prisma } from "../../lib/prisma.js";
import { webAppLink } from "../../config/urls.js";
import { minuteOfPakistanDay } from "../../config/locale.js";
import { smsWorker } from "../sms/sms.service.js";
import pushService from "../push/push.service.js";

/**
 * Anonymous voice calls inside a contact chat. The server owns the call: it is recorded as a
 * CallSession from the first ring, so the person being called can open the chat at any point
 * during the ring and still be offered the call ("ring-through").
 */
export type CallRole = "SCANNER" | "OWNER";

/** How long a call rings before it counts as missed. */
export const RING_SECONDS = 60;
/** A scanner who was not answered this many times in one chat cannot ring the owner again. */
const MAX_UNANSWERED_SCANNER_CALLS = 3;
/** One "someone is calling you" SMS per chat in this window, however often the scanner retries. */
const CALL_SMS_COOLDOWN_MS = 5 * 60 * 1000;

export type CallRefusal = "chat_ended" | "calls_disabled" | "quiet_hours" | "limit" | "busy";

/** What happened to a call, stored as the content of a SYSTEM chat message. The web app turns it into words. */
export const callEvent = {
    missed: "call:missed",
    declined: "call:declined",
    ended: (seconds: number) => `call:ended:${seconds}`,
} as const;

const describeCallEvent = (content: string): string | null => {
    if (content === callEvent.missed) return "Missed call";
    if (content === callEvent.declined) return "Call declined";
    if (content.startsWith("call:ended:")) return "Voice call";
    return null;
};

const otherRole = (role: CallRole): CallRole => (role === "SCANNER" ? "OWNER" : "SCANNER");

/** The call that is ringing or in progress in this chat, if any. */
const findLive = (interactionId: string) =>
    prisma.callSession.findFirst({
        where: { interactionId, status: { in: ["RINGING", "ACCEPTED"] } },
        orderBy: { startedAt: "desc" },
    });

/** Quiet hours are minutes of the Pakistani day and may wrap past midnight (e.g. 23:00 to 07:00). */
const inQuietHours = (start: number | null, end: number | null, now: Date = new Date()): boolean => {
    if (start === null || end === null || start === end) return false;
    const minute = minuteOfPakistanDay(now);
    return start < end ? minute >= start && minute < end : minute >= start || minute < end;
};

const loadInteraction = (interactionId: string) =>
    prisma.qRInteraction.findUnique({
        where: { id: interactionId },
        select: {
            id: true,
            status: true,
            expiresAt: true,
            sessionId: true,
            ownerUserId: true,
            ownerToken: true,
            sticker: { select: { plan: true, asset: { select: { allowCalls: true, vehicle: { select: { registrationNumber: true } } } } } },
            owner: { select: { phoneNumber: true, quietHoursStart: true, quietHoursEnd: true } },
        },
    });

type CallInteraction = NonNullable<Awaited<ReturnType<typeof loadInteraction>>>;

const isOpen = (interaction: Pick<CallInteraction, "status" | "expiresAt">) =>
    interaction.status === "ACTIVE" && (interaction.expiresAt === null || interaction.expiresAt > new Date());

/** Voice calls come with the Pro and Premium plans; Simple stickers offer messaging and emergency contacts only. */
const planAllowsCalls = (plan: "SIMPLE" | "PRO" | "PREMIUM") => plan !== "SIMPLE";

/** Whether this sticker's plan includes calls and its owner accepts them (the per-vehicle "Allow anonymous calls" switch). */
const callsAllowedFor = async (stickerId: string | null): Promise<boolean> => {
    if (!stickerId) return true;
    const sticker = await prisma.sticker.findUnique({ where: { id: stickerId }, select: { plan: true, asset: { select: { allowCalls: true } } } });
    if (!sticker) return true;
    return planAllowsCalls(sticker.plan) && (sticker.asset?.allowCalls ?? true);
};

/** Why a scanner may not ring the owner right now, or null when they may. Owners calling back are never limited. */
const scannerRefusal = async (interaction: CallInteraction): Promise<CallRefusal | null> => {
    if (interaction.sticker && !planAllowsCalls(interaction.sticker.plan)) return "calls_disabled";
    if (interaction.sticker?.asset && !interaction.sticker.asset.allowCalls) return "calls_disabled";
    if (inQuietHours(interaction.owner?.quietHoursStart ?? null, interaction.owner?.quietHoursEnd ?? null)) return "quiet_hours";

    const unanswered = await prisma.callSession.count({
        where: { interactionId: interaction.id, callerRole: "SCANNER", status: { in: ["MISSED", "REJECTED"] } },
    });
    return unanswered >= MAX_UNANSWERED_SCANNER_CALLS ? "limit" : null;
};

const start = async (interactionId: string, callerRole: CallRole) => {
    const interaction = await loadInteraction(interactionId);
    if (!interaction || !isOpen(interaction)) return { ok: false as const, reason: "chat_ended" as const };
    if (await findLive(interactionId)) return { ok: false as const, reason: "busy" as const };

    if (callerRole === "SCANNER") {
        const reason = await scannerRefusal(interaction);
        if (reason) return { ok: false as const, reason };
    }

    const call = await prisma.callSession.create({
        data: {
            interactionId,
            callerSessionId: interaction.sessionId,
            callerRole,
            receiverUserId: callerRole === "SCANNER" ? interaction.ownerUserId : null,
            status: "RINGING",
            startedAt: new Date(),
        },
    });
    return { ok: true as const, call };
};

/** Moves the chat's live call to a new state, but only from the expected state and only by the allowed side. */
const transition = async (
    interactionId: string,
    from: "RINGING" | "ACCEPTED",
    allowed: (callerRole: CallRole) => boolean,
    data: { status: "ACCEPTED" | "REJECTED" | "MISSED" | "ENDED"; answeredAt?: Date; endedAt?: Date },
) => {
    const live = await findLive(interactionId);
    if (!live || live.status !== from || !allowed(live.callerRole)) return null;
    return prisma.callSession.update({ where: { id: live.id }, data });
};

/** The person being called picks up. */
const accept = (interactionId: string, byRole: CallRole) =>
    transition(interactionId, "RINGING", (caller) => caller !== byRole, { status: "ACCEPTED", answeredAt: new Date() });

/** The person being called declines. */
const reject = (interactionId: string, byRole: CallRole) =>
    transition(interactionId, "RINGING", (caller) => caller !== byRole, { status: "REJECTED", endedAt: new Date() });

/** The caller gave up while it was still ringing. */
const cancel = (interactionId: string, byRole: CallRole) =>
    transition(interactionId, "RINGING", (caller) => caller === byRole, { status: "MISSED", endedAt: new Date() });

/** Nobody picked up within RING_SECONDS. */
const expire = (interactionId: string) => transition(interactionId, "RINGING", () => true, { status: "MISSED", endedAt: new Date() });

/** Either side hangs up a call in progress. */
const end = (interactionId: string) => transition(interactionId, "ACCEPTED", () => true, { status: "ENDED", endedAt: new Date() });

/**
 * Adds the call to the chat's history as a SYSTEM message attributed to the caller, so both
 * sides (and the owner's notifications) see "Missed call", "Call declined" or the call's length.
 */
const recordEvent = async (call: { interactionId: string; callerSessionId: string; callerRole: CallRole; receiverUserId: string | null }, content: string) =>
    prisma.message.create({
        data: {
            interactionId: call.interactionId,
            senderSessionId: call.callerSessionId,
            senderRole: call.callerRole,
            receiverUserId: call.receiverUserId,
            content,
            messageType: "SYSTEM",
            status: "SENT",
            sentAt: new Date(),
        },
    });

const callDurationSeconds = (call: { answeredAt: Date | null; endedAt: Date | null }): number =>
    call.answeredAt && call.endedAt ? Math.max(0, Math.round((call.endedAt.getTime() - call.answeredAt.getTime()) / 1000)) : 0;

/**
 * Tells an owner that a scanner is ringing them: always a push (the service worker drops it if
 * the chat is already on screen), plus an SMS when they are not in the chat, at most once per
 * cooldown so repeated attempts do not burn the SMS package.
 */
const alertOwnerOfIncomingCall = async (callId: string, interactionId: string, ownerInChat: boolean) => {
    const interaction = await loadInteraction(interactionId);
    if (!interaction?.ownerToken) return;

    pushService.notifyOwnerOfChat(interaction.ownerUserId, interaction.ownerToken, {
        title: "Incoming call on PakLink",
        body: "Someone at your vehicle is calling you. Tap to answer.",
        ring: true,
    });

    const ownerPhone = interaction.owner?.phoneNumber;
    if (ownerInChat || !ownerPhone) return;

    const recentCalls = await prisma.callSession.count({
        where: { interactionId, callerRole: "SCANNER", id: { not: callId }, startedAt: { gte: new Date(Date.now() - CALL_SMS_COOLDOWN_MS) } },
    });
    if (recentCalls > 0) return;

    const plate = interaction.sticker?.asset?.vehicle?.registrationNumber;
    await smsWorker.enqueue({
        phoneNumber: ownerPhone,
        message: `PakLink: Someone is calling you about your vehicle${plate ? ` (Plate: ${plate})` : ""}. Tap to answer: ${webAppLink(`/contact/o/${interaction.ownerToken}`)}`,
    });
};

/** One more buzz for a call that is still ringing; the first alert (with the SMS) is `alertOwnerOfIncomingCall`. */
const nudgeOwnerOfRingingCall = async (interactionId: string) => {
    const interaction = await loadInteraction(interactionId);
    if (!interaction?.ownerToken) return;
    pushService.notifyOwnerOfChat(interaction.ownerUserId, interaction.ownerToken, {
        title: "Incoming call on PakLink",
        body: "Still ringing. Tap to answer.",
        ring: true,
    });
};

const notifyOwnerOfMissedCall = async (interactionId: string) => {
    const interaction = await loadInteraction(interactionId);
    if (!interaction) return;
    pushService.notifyOwnerOfChat(interaction.ownerUserId, interaction.ownerToken, {
        title: "Missed call on PakLink",
        body: "Someone at your vehicle tried to call you. Tap to call back.",
    });
};

/** After a restart nobody is connected, so any call left ringing or in progress can never finish on its own. */
const closeOrphanedCalls = async () => {
    const now = new Date();
    await prisma.callSession.updateMany({ where: { status: "RINGING" }, data: { status: "MISSED", endedAt: now } });
    await prisma.callSession.updateMany({ where: { status: "ACCEPTED" }, data: { status: "ENDED", endedAt: now } });
};

export default {
    findLive,
    start,
    accept,
    reject,
    cancel,
    expire,
    end,
    recordEvent,
    callDurationSeconds,
    callsAllowedFor,
    alertOwnerOfIncomingCall,
    nudgeOwnerOfRingingCall,
    notifyOwnerOfMissedCall,
    closeOrphanedCalls,
    describeCallEvent,
    otherRole,
};
