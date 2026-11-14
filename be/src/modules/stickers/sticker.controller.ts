import type { Request, Response } from "express";
import stickerService from "./sticker.service.js";
import { AppError } from "../../utils/AppError.js";

const getStickers = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    try {
        const stickers = await stickerService.getUserStickers(userId);
        res.status(200).json({ stickers });
    } catch (error: any) {
        throw new AppError("Failed to fetch stickers", 500);
    }
};

const activateSticker = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    const { id } = req.params;

    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    try {
        const sticker = await stickerService.activateSticker(userId, id as string);
        res.status(200).json({ message: "Sticker activated successfully", sticker });
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError(error.message || "Failed to activate sticker", 400);
    }
};

const attachSticker = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    const { id } = req.params;
    const { assetId } = req.body;

    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }
    
    if (!assetId) {
        throw new AppError("Asset ID is required", 400);
    }

    try {
        const sticker = await stickerService.attachStickerToAsset(userId, id as string, assetId);
        res.status(200).json({ message: "Sticker attached successfully", sticker });
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError(error.message || "Failed to attach sticker", 400);
    }
};

const detachSticker = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    const { id } = req.params;

    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    try {
        const sticker = await stickerService.detachStickerFromAsset(userId, id as string);
        res.status(200).json({ message: "Sticker detached successfully", sticker });
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError(error.message || "Failed to detach sticker", 400);
    }
};

const reportSticker = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    const { id } = req.params;

    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    try {
        const sticker = await stickerService.reportSticker(userId, id as string);
        res.status(200).json({ message: "Sticker reported successfully", sticker });
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError(error.message || "Failed to report sticker", 400);
    }
};

export default {
    getStickers,
    activateSticker,
    attachSticker,
    detachSticker,
    reportSticker,
};
