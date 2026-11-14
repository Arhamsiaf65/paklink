import type { Request, Response } from "express";
import assetService from "./asset.service.js";
import { AppError } from "../../utils/AppError.js";

const createVehicleAsset = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    const { name, registrationNumber, make, model, color } = req.body;
    
    try {
        const asset = await assetService.createVehicle(
            userId,
            name,
            registrationNumber,
            make,
            model,
            color
        );
        res.status(201).json({ message: "Vehicle asset created successfully", asset });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to create vehicle asset", 400);
    }
};

const getAssets = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError("Unauthorized", 401);
    }

    try {
        const assets = await assetService.getUserAssets(userId);
        res.status(200).json({ assets });
    } catch (error: any) {
        throw new AppError("Failed to fetch assets", 500);
    }
};

const createGeneralAsset = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const { type, name } = req.body;
    try {
        const asset = await assetService.createGeneralAsset(userId, type, name);
        res.status(201).json({ message: "Asset created successfully", asset });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to create asset", 400);
    }
};

const updateSettings = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const id = req.params.id as string;
    const { allowCalls, allowMessages, allowEmergencyAlerts } = req.body;

    try {
        await assetService.updateAssetSettings(userId, id, allowCalls, allowMessages, allowEmergencyAlerts);
        res.status(200).json({ message: "Asset settings updated" });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to update asset settings", 400);
    }
};

const updateAllSettings = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const { allowCalls, allowMessages, allowEmergencyAlerts } = req.body;

    try {
        const result = await assetService.updateAllSettings(userId, allowCalls, allowMessages, allowEmergencyAlerts);
        res.status(200).json({ message: `Updated settings for ${result.count} assets` });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to update all asset settings", 400);
    }
};

const deleteAsset = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const id = req.params.id as string;

    try {
        await assetService.deleteAsset(userId, id);
        res.status(200).json({ message: "Asset deleted successfully" });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to delete asset", 400);
    }
};

export default {
    createVehicleAsset,
    createGeneralAsset,
    getAssets,
    updateSettings,
    updateAllSettings,
    deleteAsset,
};
