import type { Request, Response, NextFunction } from "express";
import contactService from "./contact.service.js";
import { verifyAccessToken } from "../../utils/jwt.util.js";
import crypto from "node:crypto";
import { z } from "zod";
import { AppError } from "../../utils/AppError.js";
import { coordinatesSchema } from "../../lib/coordinates.js";
import { readAccessToken } from "../../middleware/auth.middleware.js";
import { crossSiteCookieOptions } from "../auth/auth.cookies.js";

/** Long-lived, HttpOnly cookie that tells one scanner browser from another, so an owner's block can follow the device. */
const SCANNER_DEVICE_COOKIE = "scannerDevice";
const SCANNER_DEVICE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const hashDevice = (deviceId: string) => crypto.createHash("sha256").update(deviceId).digest("hex");

/** The scanner's device id, created and stored in a cookie on the first scan. Returns its hash only. */
const identifyScannerDevice = (req: Request, res: Response): string => {
    const existing = req.cookies?.[SCANNER_DEVICE_COOKIE];
    if (typeof existing === "string" && /^[a-f0-9]{64}$/.test(existing)) return hashDevice(existing);
    const deviceId = crypto.randomBytes(32).toString("hex");
    res.cookie(SCANNER_DEVICE_COOKIE, deviceId, { ...crossSiteCookieOptions(), maxAge: SCANNER_DEVICE_MAX_AGE_MS });
    return hashDevice(deviceId);
};

const initiateSchema = z.object({
    identifier: z.string().min(1),
    customMessage: z.string().max(500).optional(),
    /** The scanner's position, if they allowed it: shown to the owner as the first message. */
    location: coordinatesSchema.optional(),
});

const initiateContact = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const parsed = initiateSchema.safeParse(req.body);
        if (!parsed.success) throw new AppError("Invalid input", 400);
        const { identifier, customMessage, location } = parsed.data;
        const result = await contactService.initiateContact(identifier, customMessage, location, identifyScannerDevice(req, res));
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const getSession = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.params.token as string;
        
        // Optional auth: a signed-in owner opening their own chat is recognised; anyone else is anonymous.
        let userId: string | undefined;
        const accessToken = readAccessToken(req);
        
        if (accessToken) {
            try {
                userId = verifyAccessToken(accessToken, "user").sub;
            } catch (err) {
                // Ignore invalid token here; the user simply acts as unauthenticated
            }
        }

        const session = await contactService.getSession(token, userId);
        res.status(200).json(session);
    } catch (error) {
        next(error);
    }
};

const uploadImage = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.params.token as string;
        const file = req.file;

        if (!file) {
            return res.status(400).json({ message: "No image file provided" });
        }
        
        // Strict validation
        const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedMimeTypes.includes(file.mimetype)) {
            return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, and WebP are allowed." });
        }

        const message = await contactService.uploadImageMessage(token, file);
        res.status(201).json(message);
    } catch (error) {
        next(error);
    }
};

const blockScanner = async (req: Request, res: Response, next: NextFunction) => {
    try {
        // The owner token in the URL is the credential here, exactly as for reading the chat.
        await contactService.blockScanner(req.params.token as string);
        res.status(204).end();
    } catch (error) {
        next(error);
    }
};

export default {
    initiateContact,
    getSession,
    uploadImage,
    blockScanner,
};
