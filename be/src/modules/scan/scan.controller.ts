import type { Request, Response } from "express";
import { z } from "zod";
import scanService from "./scan.service.js";
import { AppError } from "../../utils/AppError.js";

const triggerAlertSchema = z.object({
    alertType: z.string().min(1, "Alert type is required"),
    method: z.enum(["whatsapp", "phone", "emergency"]),
});

const getAssetPublicDetails = async (req: Request, res: Response) => {
    const { identifier } = req.params;

    if (!identifier) {
        throw new AppError("Asset identifier is required", 400);
    }

    try {
        const details = await scanService.getAssetPublicDetails(identifier as string);
        res.status(200).json(details);
    } catch (error: any) {
        throw new AppError(error.message || "Failed to fetch asset details", error.statusCode || 404);
    }
};

const triggerAlert = async (req: Request, res: Response) => {
    const { identifier } = req.params;

    if (!identifier) {
        throw new AppError("Asset identifier is required", 400);
    }

    const parsed = triggerAlertSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid input", 400);
    }

    try {
        const { alertType, method } = parsed.data;
        const result = await scanService.triggerAlert(identifier as string, alertType, method);
        res.status(200).json(result);
    } catch (error: any) {
        throw new AppError(error.message || "Failed to trigger alert", error.statusCode || 400);
    }
};

export default {
    getAssetPublicDetails,
    triggerAlert,
};
