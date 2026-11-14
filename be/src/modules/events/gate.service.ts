import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { redisClient } from '../../utils/redis.util.js';
import { AppError } from '../../utils/AppError.js';
import { consumeFromWindow } from '../../lib/slidingWindow.js';
import { webAppLink } from '../../config/urls.js';
import { consumeOtp, issueOtp } from '../auth/otp.service.js';
import { sendSmsImmediate } from '../sms/sms.service.js';
import { resolveEventStatus } from './event.lifecycle.js';
import { findKnownDriver, markKnownDriverUsed, rememberDriver } from './known-driver.service.js';
import { maskPhone, plateKeyOf } from './plate.util.js';

/**
 * Gate entry. A car is admitted only with a verified driver number: either the driver reads out a
 * code texted to the number security typed, or the car is recognised (VIP, PakLink owner, remembered
 * driver) and security confirms it with one tap. Admitting assigns the first free parking space.
 */

/** A pending entry waits this long for its code; nothing is written to the database until it is confirmed. */
const PENDING_ENTRY_TTL_SECONDS = 5 * 60;
/** Each code is an SMS that costs money, so an event can only trigger so many per minute. */
const CODES_PER_EVENT_PER_MINUTE = 30;
/** Two gatekeepers can race for the same space; the loser simply takes the next free one. */
const MAX_SLOT_RETRIES = 4;
const MIN_PLATE_KEY_LENGTH = 3;
const REMEMBER_NOTE = 'PakLink will remember your number and plate for 12 months so you are not asked again at PakLink events.';

export type RecognisedVia = 'vip' | 'pre_registered' | 'paklink_owner' | 'known_driver';

/** Cars an organiser or the driver registered ahead of the event. */
const PRE_REGISTERED_SOURCES = ['VIP_PRE_REGISTERED', 'SELF_REGISTERED'] as const;

interface PendingEntry {
    plateNumber: string;
    plateKey: string;
    phoneNumber: string;
    /** True when the car was recognised, so no code is needed. */
    verified: boolean;
    recognisedVia: RecognisedVia | null;
    knownDriverId: string | null;
    rememberDriver: boolean;
}

export interface EntryRequest {
    plateNumber: string;
    /** Required unless the car is recognised. Already normalised to +92... by the caller. */
    eventPhone?: string | undefined;
    rememberDriver: boolean;
}

export type EntryOutcome =
    | { status: 'code_sent'; entryId: string; maskedPhone: string }
    | { status: 'recognised'; entryId: string; maskedPhone: string; via: RecognisedVia }
    /** The car is not recognised: ask for the driver's number, then request again with it. */
    | { status: 'phone_needed' };

const pendingKey = (eventId: string, entryId: string) => `event-entry:${eventId}:${entryId}`;

const loadOpenEvent = async (eventId: string) => {
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new AppError('Event not found', 404);
    const status = resolveEventStatus(event);
    if (status === 'ENDED' || status === 'CANCELLED') throw new AppError('This event is closed, so cars cannot be admitted.', 409);
    return event;
};

const parkedVisit = (eventId: string, plateKey: string) =>
    prisma.eventVehicle.findFirst({ where: { eventId, plateKey, entryStatus: 'ENTERED' }, include: { slot: { select: { label: true } } } });

/** The phone of a PakLink user who registered this plate (their number was verified when they signed up). */
const findPakLinkOwnerPhone = async (plateKey: string): Promise<string | null> => {
    const digits = plateKey.replace(/\D/g, '');
    if (!digits) return null;
    const candidates = await prisma.vehicle.findMany({
        where: { registrationNumber: { contains: digits } },
        include: { asset: { include: { user: { select: { phoneNumber: true } } } } },
        take: 25,
    });
    return candidates.find((vehicle) => plateKeyOf(vehicle.registrationNumber) === plateKey)?.asset.user.phoneNumber ?? null;
};

interface Recognition {
    via: RecognisedVia;
    phoneNumber: string;
    knownDriverId: string | null;
}

const recognise = async (eventId: string, plateKey: string): Promise<Recognition | null> => {
    const expected = await prisma.eventVehicle.findFirst({ where: { eventId, plateKey, source: { in: [...PRE_REGISTERED_SOURCES] }, entryStatus: 'EXPECTED' } });
    if (expected?.eventPhone) return { via: expected.source === 'SELF_REGISTERED' ? 'pre_registered' : 'vip', phoneNumber: expected.eventPhone, knownDriverId: null };

    const ownerPhone = await findPakLinkOwnerPhone(plateKey);
    if (ownerPhone) return { via: 'paklink_owner', phoneNumber: ownerPhone, knownDriverId: null };

    const known = await findKnownDriver(plateKey);
    return known ? { via: 'known_driver', phoneNumber: known.phoneNumber, knownDriverId: known.id } : null;
};

/** Step 1: security has the plate (and a number unless the car is recognised). Sends a code, or asks for a one-tap confirm. */
export const requestEntry = async (eventId: string, request: EntryRequest): Promise<EntryOutcome> => {
    await loadOpenEvent(eventId);

    const plateKey = plateKeyOf(request.plateNumber);
    if (plateKey.length < MIN_PLATE_KEY_LENGTH) throw new AppError('Enter the number plate.', 400);

    const parked = await parkedVisit(eventId, plateKey);
    if (parked) throw new AppError(`This car is already inside, parked at ${parked.slot?.label ?? 'a space'}.`, 409);
    if ((await prisma.parkingSlot.count({ where: { eventId, occupant: { is: null } } })) === 0) {
        throw new AppError('The parking is full.', 409);
    }

    const entryId = randomUUID();
    const recognition = await recognise(eventId, plateKey);

    if (recognition) {
        const pending: PendingEntry = {
            plateNumber: request.plateNumber.trim(),
            plateKey,
            phoneNumber: recognition.phoneNumber,
            verified: true,
            recognisedVia: recognition.via,
            knownDriverId: recognition.knownDriverId,
            rememberDriver: false,
        };
        await redisClient.setEx(pendingKey(eventId, entryId), PENDING_ENTRY_TTL_SECONDS, JSON.stringify(pending));
        return { status: 'recognised', entryId, maskedPhone: maskPhone(recognition.phoneNumber), via: recognition.via };
    }

    if (!request.eventPhone) return { status: 'phone_needed' };

    const decision = await consumeFromWindow(`event-entry-sms:${eventId}`, 60_000, CODES_PER_EVENT_PER_MINUTE);
    if (!decision.allowed) throw new AppError('Too many codes were sent for this event. Wait a moment and try again.', 429);

    await issueOtp(request.eventPhone, 'event-entry', request.rememberDriver ? REMEMBER_NOTE : undefined);
    const pending: PendingEntry = {
        plateNumber: request.plateNumber.trim(),
        plateKey,
        phoneNumber: request.eventPhone,
        verified: false,
        recognisedVia: null,
        knownDriverId: null,
        rememberDriver: request.rememberDriver,
    };
    await redisClient.setEx(pendingKey(eventId, entryId), PENDING_ENTRY_TTL_SECONDS, JSON.stringify(pending));
    return { status: 'code_sent', entryId, maskedPhone: maskPhone(request.eventPhone) };
};

interface Admission {
    eventId: string;
    plateNumber: string;
    plateKey: string;
    phoneNumber: string | null;
    contactVerified: boolean;
    overrideReason: string | null;
}

const isUniqueViolation = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** Parks the car in the first free space, in one transaction. A lost race for a space is retried. */
const admit = async (admission: Admission) => {
    for (let attempt = 1; ; attempt++) {
        try {
            return await prisma.$transaction(async (tx) => {
                // One car at a time per event: cars arriving together queue here instead of racing for the same
                // space, and a double tap on one plate cannot park it twice. The unique slotId stays as the backstop.
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${admission.eventId}))`;

                const alreadyInside = await tx.eventVehicle.findFirst({
                    where: { eventId: admission.eventId, plateKey: admission.plateKey, entryStatus: 'ENTERED' },
                    include: { slot: { select: { label: true } } },
                });
                if (alreadyInside) throw new AppError(`This car is already inside, parked at ${alreadyInside.slot?.label ?? 'a space'}.`, 409);

                const slot = await tx.parkingSlot.findFirst({
                    where: { eventId: admission.eventId, occupant: { is: null } },
                    orderBy: [{ area: { sortOrder: 'asc' } }, { row: 'asc' }, { column: 'asc' }],
                });
                if (!slot) throw new AppError('The parking is full.', 409);

                const now = new Date();
                const visitData = {
                    entryStatus: 'ENTERED' as const,
                    entryTime: now,
                    slotId: slot.id,
                    eventPhone: admission.phoneNumber,
                    contactVerifiedAt: admission.contactVerified ? now : null,
                    overrideReason: admission.overrideReason,
                };
                const vip = await tx.eventVehicle.findFirst({
                    where: { eventId: admission.eventId, plateKey: admission.plateKey, source: { in: [...PRE_REGISTERED_SOURCES] }, entryStatus: 'EXPECTED' },
                });
                const include = { slot: { select: { label: true } } } as const;
                return vip
                    ? tx.eventVehicle.update({ where: { id: vip.id }, data: visitData, include })
                    : tx.eventVehicle.create({
                          data: { eventId: admission.eventId, plateNumber: admission.plateNumber, plateKey: admission.plateKey, source: 'WALK_IN', ...visitData },
                          include,
                      });
            });
        } catch (error) {
            if (!isUniqueViolation(error) || attempt >= MAX_SLOT_RETRIES) throw error;
        }
    }
};

const textParkingDetails = async (phoneNumber: string, slotLabel: string, forgetToken: string | null) => {
    const forget = forgetToken ? ` PakLink will remember your number and plate for 12 months. Forget me: ${webAppLink(`/forget/${forgetToken}`)}` : '';
    try {
        await sendSmsImmediate(phoneNumber, `You are parked at ${slotLabel}.${forget}`);
    } catch (error) {
        // The car is already admitted; a failed courtesy text must not undo or block that.
        console.error('[gate] could not text the parking details', error);
    }
};

/** Step 2: the driver's code (or, for a recognised car, nothing) is confirmed and the car is parked. */
export const confirmEntry = async (eventId: string, entryId: string, code: string | undefined) => {
    await loadOpenEvent(eventId);

    const raw = await redisClient.get(pendingKey(eventId, entryId));
    if (!raw) throw new AppError('This entry expired. Start again.', 410);
    const pending = JSON.parse(raw) as PendingEntry;

    if (!pending.verified) {
        if (!code) throw new AppError("Enter the code the driver received.", 400);
        await consumeOtp(pending.phoneNumber, 'event-entry', code);
    }

    const visit = await admit({
        eventId,
        plateNumber: pending.plateNumber,
        plateKey: pending.plateKey,
        phoneNumber: pending.phoneNumber,
        contactVerified: true,
        overrideReason: null,
    });
    await redisClient.del(pendingKey(eventId, entryId));

    if (pending.knownDriverId) await markKnownDriverUsed(pending.knownDriverId);
    const forgetToken = pending.rememberDriver ? await rememberDriver(pending.plateKey, pending.phoneNumber) : null;
    void textParkingDetails(pending.phoneNumber, visit.slot?.label ?? 'your space', forgetToken);
    return visit;
};

/** For the organiser when the SMS gateway is down: admit without a code, on the record. */
export const overrideEntry = async (eventId: string, input: { plateNumber: string; eventPhone?: string | undefined; reason: string }) => {
    await loadOpenEvent(eventId);
    const plateKey = plateKeyOf(input.plateNumber);
    if (plateKey.length < MIN_PLATE_KEY_LENGTH) throw new AppError('Enter the number plate.', 400);
    return admit({
        eventId,
        plateNumber: input.plateNumber.trim(),
        plateKey,
        phoneNumber: input.eventPhone ?? null,
        contactVerified: false,
        overrideReason: input.reason,
    });
};

/** The car leaves: it is marked exited and its space is free for the next car. */
export const exitVisit = async (eventId: string, visitId: string) => {
    const left = await prisma.eventVehicle.updateMany({
        where: { id: visitId, eventId, entryStatus: 'ENTERED' },
        data: { entryStatus: 'EXITED', exitTime: new Date(), slotId: null },
    });
    if (left.count === 0) throw new AppError('That car is not inside.', 404);
    return prisma.eventVehicle.findUniqueOrThrow({ where: { id: visitId } });
};
