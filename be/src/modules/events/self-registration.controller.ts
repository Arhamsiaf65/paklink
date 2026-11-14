import type { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../utils/AppError.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { pakistaniMobileSchema } from '../../utils/phone.js';
import { confirmSelfRegistration, requestSelfRegistration } from './self-registration.service.js';

const publicTokenOf = (req: Request): string => {
    const { publicToken } = req.params;
    if (!publicToken || Array.isArray(publicToken)) throw new AppError('Event token is required', 400);
    return publicToken;
};

const requestSchema = z.object({
    plateNumber: z.string().trim().min(3, 'Enter your number plate.').max(20),
    phoneNumber: pakistaniMobileSchema,
    rememberDriver: z.boolean().default(false),
});

export const requestRegistration = catchAsync(async (req: Request, res: Response) => {
    const body = requestSchema.parse(req.body);
    const result = await requestSelfRegistration(publicTokenOf(req), body);
    res.status(200).json({ status: 'success', data: result });
});

const confirmSchema = z.object({
    registrationId: z.string().min(1),
    code: z.string().trim().regex(/^\d{6}$/, 'The code has 6 digits.'),
});

export const confirmRegistration = catchAsync(async (req: Request, res: Response) => {
    const { registrationId, code } = confirmSchema.parse(req.body);
    const result = await confirmSelfRegistration(publicTokenOf(req), registrationId, code);
    res.status(201).json({ status: 'success', data: result });
});
