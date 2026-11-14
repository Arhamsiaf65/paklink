import { randomBytes } from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { decryptPhone, encryptPhone, hashPhone } from './driver-data.crypto.js';

/** How long a driver stays remembered after agreeing. */
const REMEMBER_MONTHS = 12;
const PURGE_INTERVAL_MS = 60 * 60 * 1000;

export interface KnownDriverMatch {
    id: string;
    phoneNumber: string;
}

const expiryFrom = (from: Date) => {
    const expiresAt = new Date(from);
    expiresAt.setMonth(expiresAt.getMonth() + REMEMBER_MONTHS);
    return expiresAt;
};

/** A point read by plate (indexed), so it stays fast with millions of remembered drivers. Expired records are ignored. */
export const findKnownDriver = async (plateKey: string, now: Date = new Date()): Promise<KnownDriverMatch | null> => {
    const driver = await prisma.knownDriver.findFirst({
        where: { plateKey, expiresAt: { gt: now } },
        orderBy: { consentedAt: 'desc' },
    });
    return driver ? { id: driver.id, phoneNumber: decryptPhone(driver.phoneEncrypted) } : null;
};

/** Saves (or renews) a driver who agreed to be remembered. Returns the secret for their "forget me" link. */
export const rememberDriver = async (plateKey: string, phoneNumber: string, now: Date = new Date()): Promise<string> => {
    const saved = await prisma.knownDriver.upsert({
        where: { plateKey_phoneHash: { plateKey, phoneHash: hashPhone(phoneNumber) } },
        create: {
            plateKey,
            phoneHash: hashPhone(phoneNumber),
            phoneEncrypted: encryptPhone(phoneNumber),
            consentedAt: now,
            expiresAt: expiryFrom(now),
            forgetToken: randomBytes(24).toString('hex'),
        },
        update: { phoneEncrypted: encryptPhone(phoneNumber), consentedAt: now, expiresAt: expiryFrom(now) },
    });
    return saved.forgetToken;
};

export const markKnownDriverUsed = async (id: string, now: Date = new Date()): Promise<void> => {
    await prisma.knownDriver.update({ where: { id }, data: { lastUsedAt: now } });
};

/** Deletes the record behind a "forget me" link. True when something was deleted. */
export const forgetKnownDriver = async (forgetToken: string): Promise<boolean> =>
    (await prisma.knownDriver.deleteMany({ where: { forgetToken } })).count > 0;

export const purgeExpiredKnownDrivers = async (now: Date = new Date()): Promise<number> =>
    (await prisma.knownDriver.deleteMany({ where: { expiresAt: { lte: now } } })).count;

/** Remembered drivers are personal data: once consent has lapsed the record is removed, not just ignored. */
export const startKnownDriverPurgeScheduler = (): void => {
    const run = () =>
        purgeExpiredKnownDrivers().catch((error) => console.error('[known-drivers] purge failed', error));
    void run();
    setInterval(run, PURGE_INTERVAL_MS).unref();
};
