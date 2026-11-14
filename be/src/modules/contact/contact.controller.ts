import type { Request, Response, NextFunction } from "express";
import contactService from "./contact.service.js";
import { verifyAccessToken } from "../../utils/jwt.util.js";

const initiateContact = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { identifier, customMessage } = req.body;
        const result = await contactService.initiateContact(identifier, customMessage);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const getSession = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.params.token as string;
        
        // Optional auth: Try to extract userId from cookies if present
        let userId: string | undefined;
        const accessToken = req.cookies?.accessToken;
        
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
