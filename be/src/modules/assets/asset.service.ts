import assetRepository from "./asset.repository.js";
import { AppError } from "../../utils/AppError.js";

const createVehicle = async (
    userId: string, 
    name: string, 
    registrationNumber: string,
    make?: string,
    model?: string,
    color?: string
) => {
    if (!name || !registrationNumber) {
        throw new AppError("Asset name and Vehicle registration number are required", 400);
    }
    
    // Might want to add error catching for unique constraint violation on registrationNumber
    try {
        return await assetRepository.createVehicleAsset({
            userId,
            type: "VEHICLE",
            name,
            registrationNumber,
            make,
            model,
            color,
        });
    } catch (error: any) {
        if (error.code === 'P2002') {
            throw new AppError("A vehicle with this registration number already exists.", 400);
        }
        throw error;
    }
};

const getUserAssets = async (userId: string) => {
    return assetRepository.getAssetsByUserId(userId);
};

const createGeneralAsset = async (userId: string, type: "LUGGAGE" | "OTHER", name: string) => {
    if (!name || !type) {
        throw new AppError("Asset name and type are required", 400);
    }
    return assetRepository.createGeneralAsset(userId, type, name);
};

const updateAssetSettings = async (userId: string, assetId: string, allowCalls: boolean, allowMessages: boolean, allowEmergencyAlerts: boolean) => {
    const result = await assetRepository.updateAssetSettings(assetId, userId, allowCalls, allowMessages, allowEmergencyAlerts);
    if (result.count === 0) {
        throw new AppError("Asset not found or unauthorized", 404);
    }
    return { success: true };
};

const updateAllSettings = async (userId: string, allowCalls: boolean, allowMessages: boolean, allowEmergencyAlerts: boolean) => {
    const result = await assetRepository.updateAllUserAssetsSettings(userId, allowCalls, allowMessages, allowEmergencyAlerts);
    return { success: true, count: result.count };
};

const deleteAsset = async (userId: string, assetId: string) => {
    try {
        await assetRepository.deleteAsset(assetId, userId);
        return { success: true };
    } catch (error: any) {
        throw new AppError(error.message || "Failed to delete asset", 400);
    }
};

export default {
    createVehicle,
    getUserAssets,
    createGeneralAsset,
    updateAssetSettings,
    updateAllSettings,
    deleteAsset,
};
