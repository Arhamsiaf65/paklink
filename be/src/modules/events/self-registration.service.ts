import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { redisClient } from '../../utils/redis.util.js';
import { AppError } from '../../utils/AppError.js';
import { webAppLink } from '../../config/urls.js';
import { consumeOtp, issueOtp } from '../auth/otp.service.js';
import { sendSmsImmediate } from '../sms/sms.service.js';
import { resolveEventStatus } from './event.lifecycle.js';
import { rememberDriver } from './known-driver.service.js';
import { maskPhone, plateKeyOf } from './plate.util.js';

/**
 * A driver registers their own car by scanning the event's QR code, so the gate does not have to ask for
 * their number and wait for a code. The number is confirmed here with a texted code, and the car then
 * waits as "expected": at the gate it is recognised by its plate and admitted with one tap.
 */

const PENDING_TTL_SECONDS = 10 * 60;
const MIN_PLATE_KEY_LENGTH = 3;
const REMEMBER_NOTE = 'PakLink will remember your number and plate for 12 months so you are not asked again at PakLink events.';

interface PendingRegistration {
    plateNumber: string;
    plateKey: string;
    phoneNumber: string;
    rememberDriver: boolean;
}

const pendingKey = (eventId: string, registrationId: string) => `event-self-reg:${eventId}:${registrationId}`;

const loadOpenEvent = async (publicToken: string) => {
    const event = await prisma.event.findUnique({ where: { publicToken } });
    if (!event) throw new AppError('Event not found', 404);
    const status = resolveEventStatus(event);
    if (status === 'ENDED' || status === 'CANCELLED' || status === 'DRAFT') throw new AppError('This event is not taking registrations.', 409);
    return event;
};

const assertNotAlreadyHere = async (eventId: string, plateKey: string) => {
    const existing = await prisma.eventVehicle.findFirst({
        where: { eventId, plateKey, entryStatus: { in: ['EXPECTED', 'ENTERED'] } },
        select: { entryStatus: true },
    });
    if (existing?.entryStatus === 'ENTERED') throw new AppError('This car is already inside the event.', 409);
    if (existing) throw new AppError('This car is already registered for the event.', 409);
};

/** Step 1: texts a code to the driver's number and remembers the details for ten minutes. */
export const requestSelfRegistration = async (publicToken: string, input: { plateNumber: string; phoneNumber: string; rememberDriver: boolean }) => {
    const event = await loadOpenEvent(publicToken);
    const plateKey = plateKeyOf(input.plateNumber);
    if (plateKey.length < MIN_PLATE_KEY_LENGTH) throw new AppError('Enter your number plate.', 400);
    await assertNotAlreadyHere(event.id, plateKey);

    await issueOtp(input.phoneNumber, 'event-entry', input.rememberDriver ? REMEMBER_NOTE : undefined);

    const registrationId = randomUUID();
    const pending: PendingRegistration = { plateNumber: input.plateNumber.trim(), plateKey, phoneNumber: input.phoneNumber, rememberDriver: input.rememberDriver };
    await redisClient.setEx(pendingKey(event.id, registrationId), PENDING_TTL_SECONDS, JSON.stringify(pending));
    return { registrationId, maskedPhone: maskPhone(input.phoneNumber) };
};

/** Step 2: the driver's code is checked and the car is registered as expected, with a confirmed number. */
export const confirmSelfRegistration = async (publicToken: string, registrationId: string, code: string) => {
    const event = await loadOpenEvent(publicToken);
    const raw = await redisClient.get(pendingKey(event.id, registrationId));
    if (!raw) throw new AppError('This registration expired. Start again.', 410);
    const pending = JSON.parse(raw) as PendingRegistration;

    await consumeOtp(pending.phoneNumber, 'event-entry', code);
    await assertNotAlreadyHere(event.id, pending.plateKey);

    const vehicle = await prisma.eventVehicle.create({
        data: {
            eventId: event.id,
            plateNumber: pending.plateNumber,
            plateKey: pending.plateKey,
            eventPhone: pending.phoneNumber,
            source: 'SELF_REGISTERED',
            registrationStatus: 'REGISTERED',
            entryStatus: 'EXPECTED',
            contactVerifiedAt: new Date(),
        },
    });
    await redisClient.del(pendingKey(event.id, registrationId));

    if (pending.rememberDriver) {
        const forgetToken = await rememberDriver(pending.plateKey, pending.phoneNumber);
        void sendSmsImmediate(pending.phoneNumber, `You are registered for ${event.name}. PakLink will remember your number and plate for 12 months. Forget me: ${webAppLink(`/forget/${forgetToken}`)}`).catch(
            (error) => console.error('[registration] could not text the confirmation', error),
        );
    }
    return { plateNumber: vehicle.plateNumber, eventName: event.name };
};
