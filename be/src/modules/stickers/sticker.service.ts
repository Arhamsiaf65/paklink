import stickerRepository from "./sticker.repository.js";
import assetRepository from "../assets/asset.repository.js";
import { AppError } from "../../utils/AppError.js";

const getUserStickers = async (userId: string) => {
    return stickerRepository.getStickersByUserId(userId);
};

const activateSticker = async (userId: string, stickerId: string) => {
    const sticker = await stickerRepository.findById(stickerId);
    
    if (!sticker) {
        throw new AppError("Sticker not found", 404);
    }
    
    if (sticker.userId !== userId) {
        throw new AppError("Unauthorized", 403);
    }

    if (sticker.order?.status === "PENDING") {
        throw new AppError("This sticker becomes available once its order is paid", 403);
    }
    if (sticker.order && sticker.order.fulfilment !== "DELIVERED" && sticker.order.status !== "COMPLETED") {
        throw new AppError("This sticker is still on its way to you. You can activate it once it arrives.", 403);
    }
    if (sticker.status !== "AVAILABLE") {
        throw new AppError(`Sticker cannot be activated (current status: ${sticker.status})`, 400);
    }

    return stickerRepository.updateStatus(stickerId, "ACTIVE");
};

const attachStickerToAsset = async (userId: string, stickerId: string, assetId: string) => {
    const sticker = await stickerRepository.findById(stickerId);
    
    if (!sticker) {
        throw new AppError("Sticker not found", 404);
    }

    if (sticker.userId !== userId) {
        throw new AppError("Unauthorized", 403);
    }

    if (sticker.status !== "ACTIVE") {
        throw new AppError("Sticker must be active to attach to an asset", 400);
    }

    if (sticker.assetId) {
        throw new AppError("Sticker is already attached to an asset", 400);
    }

    // Without this check a user could bind their sticker to someone else's vehicle and
    // receive that owner's scan alerts.
    const asset = await assetRepository.findOwnedAsset(assetId, userId);
    if (!asset) {
        throw new AppError("Asset not found", 404);
    }

    return stickerRepository.attachToAssetIfFree(stickerId, assetId);
};

const detachStickerFromAsset = async (userId: string, stickerId: string) => {
    const sticker = await stickerRepository.findById(stickerId);
    
    if (!sticker) {
        throw new AppError("Sticker not found", 404);
    }

    if (sticker.userId !== userId) {
        throw new AppError("Unauthorized", 403);
    }

    if (!sticker.assetId) {
        throw new AppError("Sticker is not attached to any asset", 400);
    }

    return stickerRepository.detachFromAsset(stickerId);
};

const reportSticker = async (userId: string, stickerId: string) => {
    const sticker = await stickerRepository.findById(stickerId);
    
    if (!sticker) {
        throw new AppError("Sticker not found", 404);
    }

    if (sticker.userId !== userId) {
        throw new AppError("Unauthorized", 403);
    }

    return stickerRepository.updateStatus(stickerId, "REPORTED");
};

export default {
    getUserStickers,
    activateSticker,
    attachStickerToAsset,
    detachStickerFromAsset,
    reportSticker,
};
