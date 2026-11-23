import { prisma } from '../../lib/prisma.js';
import { webAppLink } from '../../config/urls.js';
import { sendSmsImmediate } from '../sms/sms.service.js';
import pushService from '../push/push.service.js';
import { findPakLinkOwner } from './plate-owner.js';

/**
 * Tells the people behind a car when it enters or leaves an event: the driver at the gate (the number security
 * confirmed) and, when the plate belongs to a PakLink account and that is a different person, the owner too. An
 * unexpected "left" message is how an owner learns that someone else drove their car away.
 * Courtesy messages only: a failed text or push is logged and never undoes or blocks the gate action.
 */

const timeInPakistan = new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit' });

interface Movement {
    eventId: string;
    plateNumber: string;
    plateKey: string | null;
    /** The number security confirmed for the driver, when there is one. */
    driverPhone: string | null;
    at: Date;
}

export interface EntryMovement extends Movement {
    slotLabel: string | null;
    /** Link that makes PakLink forget the driver's number; only for cars that were just remembered. */
    forgetToken: string | null;
}

const sendSmsSafely = async (phoneNumber: string, message: string) => {
    try {
        await sendSmsImmediate(phoneNumber, message);
    } catch (error) {
        console.error('[gate] could not text a movement notice', error);
    }
};

const eventNameOf = async (eventId: string) => (await prisma.event.findUnique({ where: { id: eventId }, select: { name: true } }))?.name ?? 'the event';

/** Sends one text per distinct number, plus a push to the account owner. */
const deliver = async (movement: Movement, texts: { driver: string; owner: string }, push: { title: string; body: string }) => {
    const owner = movement.plateKey ? await findPakLinkOwner(movement.plateKey) : null;

    if (movement.driverPhone) await sendSmsSafely(movement.driverPhone, texts.driver);
    if (owner && owner.phoneNumber !== movement.driverPhone) await sendSmsSafely(owner.phoneNumber, texts.owner);
    if (owner) {
        await pushService
            .sendPushToUser(owner.userId, { ...push, url: '/dashboard/activity', tag: `movement-${movement.plateKey}` })
            .catch((error) => console.error('[gate] could not push a movement notice', error));
    }
};

export const notifyVehicleEntered = async (entry: EntryMovement) => {
    const eventName = await eventNameOf(entry.eventId);
    const time = timeInPakistan.format(entry.at);
    const where = entry.slotLabel ? ` and is parked at ${entry.slotLabel}` : '';
    const forget = entry.forgetToken ? ` PakLink will remember your number and plate for 12 months. Forget me: ${webAppLink(`/forget/${entry.forgetToken}`)}` : '';
    await deliver(
        entry,
        {
            driver: `PakLink: ${entry.plateNumber} entered ${eventName} at ${time}${where}.${forget}`,
            owner: `PakLink: your car ${entry.plateNumber} entered ${eventName} at ${time}${where}.`,
        },
        { title: `Your car entered ${eventName}`, body: `${entry.plateNumber} at ${time}${entry.slotLabel ? `, space ${entry.slotLabel}` : ''}.` },
    );
};

export const notifyVehicleExited = async (exit: Movement) => {
    const eventName = await eventNameOf(exit.eventId);
    const time = timeInPakistan.format(exit.at);
    await deliver(
        exit,
        {
            driver: `PakLink: ${exit.plateNumber} left ${eventName} at ${time}. Thank you for visiting.`,
            owner: `PakLink: your car ${exit.plateNumber} left ${eventName} at ${time}. If you did not expect this, contact the event organiser.`,
        },
        { title: `Your car left ${eventName}`, body: `${exit.plateNumber} at ${time}. Not you? Contact the organiser.` },
    );
};
