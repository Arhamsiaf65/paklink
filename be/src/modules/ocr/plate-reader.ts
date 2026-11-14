import { AppError } from '../../utils/AppError.js';

const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL || 'http://localhost:8000';

/** One plate the OCR service found in an image (OCR-Service/plates.py). `box` is [x1, y1, x2, y2] in the pixels of the image sent. */
export interface PlateCandidate {
    text: string;
    letters: string;
    digits: string;
    confidence: number;
    box: number[];
}

interface ImageToRead {
    buffer: Buffer;
    filename?: string | undefined;
}

/** Sends an image to the OCR service and returns the plate-shaped readings, most confident first. */
export const readPlates = async ({ buffer, filename }: ImageToRead): Promise<PlateCandidate[]> => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(buffer)]), filename || 'plate.jpg');
    try {
        const response = await fetch(`${OCR_SERVICE_URL}/plates`, { method: 'POST', body: form });
        const body = (await response.json()) as { success: boolean; plates?: PlateCandidate[]; error?: string };
        if (!body.success) throw new Error(body.error ?? 'OCR failed');
        return body.plates ?? [];
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new AppError(`OCR service unavailable: ${reason}`, 502);
    }
};

/**
 * Caps how many reads a public caller can have in flight, so strangers cannot starve the gate of OCR time.
 * Excess requests are turned away at once with 503 instead of queueing.
 */
export const createReadLimiter = (maxConcurrent: number) => {
    let inFlight = 0;
    return async <T>(work: () => Promise<T>): Promise<T> => {
        if (inFlight >= maxConcurrent) throw new AppError('The plate reader is busy. Try again in a moment.', 503);
        inFlight += 1;
        try {
            return await work();
        } finally {
            inFlight -= 1;
        }
    };
};
