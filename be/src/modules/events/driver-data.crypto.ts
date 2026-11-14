import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';

/**
 * Remembered drivers' numbers are encrypted (AES-256-GCM) so a database leak does not expose them,
 * and matched through a keyed hash (HMAC-SHA256) so the plain number is never needed for lookups.
 * The key is 32 random bytes, base64, in KNOWN_DRIVER_KEY.
 */
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

const loadKey = (): Buffer => {
    const raw = process.env.KNOWN_DRIVER_KEY?.trim();
    const key = raw ? Buffer.from(raw, 'base64') : null;
    if (!key || key.length !== KEY_BYTES) {
        throw new AppError('Remembering drivers is not configured (KNOWN_DRIVER_KEY).', 503);
    }
    return key;
};

export const hashPhone = (phoneNumber: string): string => createHmac('sha256', loadKey()).update(phoneNumber).digest('hex');

export const encryptPhone = (phoneNumber: string): string => {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', loadKey(), iv);
    const encrypted = Buffer.concat([cipher.update(phoneNumber, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
};

export const decryptPhone = (payload: string): string => {
    const bytes = Buffer.from(payload, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', loadKey(), bytes.subarray(0, IV_BYTES));
    decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8');
};
