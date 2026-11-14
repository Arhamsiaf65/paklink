import type { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { AppError } from '../../utils/AppError.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { createReadLimiter, readPlates } from '../ocr/plate-reader.js';

const MAX_FRAME_BYTES = 2 * 1024 * 1024;
const MAX_CONCURRENT_READS = 4;
const ALLOWED_TYPES: ReadonlySet<string> = new Set(['image/jpeg', 'image/png', 'image/webp']);

const limitReads = createReadLimiter(MAX_CONCURRENT_READS);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FRAME_BYTES, files: 1 },
    fileFilter: (_req, file, callback) =>
        ALLOWED_TYPES.has(file.mimetype) ? callback(null, true) : callback(new AppError('Send a JPEG, PNG or WebP image.', 415)),
});

/** Turns multer's own errors (e.g. a frame over the size limit) into the API's normal error responses. */
export const receiveFrame: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    upload.single('image')(req, res, (error: unknown) => {
        if (error instanceof multer.MulterError) {
            return next(new AppError(error.code === 'LIMIT_FILE_SIZE' ? 'That image is too large.' : 'Send one image.', error.code === 'LIMIT_FILE_SIZE' ? 413 : 400));
        }
        next(error);
    });
};

/**
 * Public: reads number plates from one camera frame. It returns the readings (text, confidence, box) and
 * nothing else; whether a plate is registered, and to whom, is never revealed here. Frames are not stored.
 */
export const readPlateFrame = catchAsync(async (req: Request, res: Response) => {
    const file = req.file;
    if (!file) throw new AppError('Image file is required', 400);

    const plates = await limitReads(() => readPlates({ buffer: file.buffer, filename: file.originalname }));
    res.status(200).json({
        status: 'success',
        data: { plates: plates.map(({ text, letters, digits, confidence, box }) => ({ text, letters, digits, confidence, box })) },
    });
});
