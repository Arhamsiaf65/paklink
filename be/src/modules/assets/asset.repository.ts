import { prisma } from "../../lib/prisma.js";
import type { AssetType } from "../../generated/prisma/client.js";

interface CreateVehicleAssetInput {
    userId: string;
    type: AssetType;
    name: string;
    registrationNumber: string;
    make?: string | undefined;
    model?: string | undefined;
    color?: string | undefined;
}

const createVehicleAsset = async (input: CreateVehicleAssetInput) => {
    return prisma.$transaction(async (tx) => {
        const asset = await tx.asset.create({
            data: {
                userId: input.userId,
                type: input.type,
                name: input.name,
            },
        });

        const vehicle = await tx.vehicle.create({
            data: {
                assetId: asset.id,
                registrationNumber: input.registrationNumber,
                make: input.make ?? null,
                model: input.model ?? null,
                color: input.color ?? null,
            },
        });

        return { ...asset, vehicle };
    });
};

const getAssetsByUserId = async (userId: string) => {
    return prisma.asset.findMany({
        where: { userId },
        include: {
            vehicle: true,
            stickers: true, // to see which stickers are attached
        },
        orderBy: { createdAt: 'desc' },
    });
};

const findOwnedAsset = async (assetId: string, userId: string) => {
    return prisma.asset.findFirst({
        where: { id: assetId, userId },
    });
};

const createGeneralAsset = async (userId: string, type: AssetType, name: string) => {
    return prisma.asset.create({
        data: {
            userId,
            type,
            name,
        }
    });
};

const updateAssetSettings = async (assetId: string, userId: string, allowCalls: boolean, allowMessages: boolean, allowEmergencyAlerts: boolean) => {
    return prisma.asset.updateMany({
        where: { id: assetId, userId },
        data: {
            allowCalls,
            allowMessages,
            allowEmergencyAlerts,
        }
    });
};

const updateAllUserAssetsSettings = async (userId: string, allowCalls: boolean, allowMessages: boolean, allowEmergencyAlerts: boolean) => {
    return prisma.asset.updateMany({
        where: { userId },
        data: {
            allowCalls,
            allowMessages,
            allowEmergencyAlerts,
        }
    });
};

const deleteAsset = async (assetId: string, userId: string) => {
    return prisma.$transaction(async (tx) => {
        // First, check if asset belongs to user
        const asset = await tx.asset.findFirst({
            where: { id: assetId, userId },
            include: { vehicle: true },
        });

        if (!asset) {
            throw new Error("Asset not found or unauthorized");
        }

        // Unlink stickers connected to this asset
        await tx.sticker.updateMany({
            where: { assetId },
            data: { assetId: null },
        });

        // If it's a vehicle, delete the vehicle record first
        if (asset.vehicle) {
            await tx.vehicle.delete({
                where: { assetId },
            });
        }

        // Delete the asset
        return tx.asset.delete({
            where: { id: assetId },
        });
    });
};

export default {
    createVehicleAsset,
    createGeneralAsset,
    getAssetsByUserId,
    findOwnedAsset,
    updateAssetSettings,
    updateAllUserAssetsSettings,
    deleteAsset,
};
