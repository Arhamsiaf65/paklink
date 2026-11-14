import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { smsWorker } from "../sms/sms.service.js";

const reverseRelation = (relation: string): string => {
    if (!relation) return "contact";
    const rel = relation.toLowerCase().trim();
    switch (rel) {
        case "mother":
        case "father":
        case "parent":
            return "child";
        case "son":
        case "daughter":
        case "child":
            return "parent";
        case "brother":
        case "sister":
            return "sibling";
        case "husband":
        case "wife":
        case "spouse":
            return "spouse";
        case "friend":
            return "friend";
        case "colleague":
            return "colleague";
        case "relative":
            return "relative";
        case "uncle":
        case "aunt":
            return "niece/nephew";
        case "grandfather":
        case "grandmother":
            return "grandchild";
        case "grandchild":
        case "grandson":
        case "granddaughter":
            return "grandparent";
        default:
            return "contact"; // Fallback for "Other" or custom
    }
};

const getAssetPublicDetails = async (identifier: string) => {
    // Determine if identifier is likely a UUID (asset ID) or a vehicle registration number
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

    let asset: any;

    if (isUUID) {
        asset = await prisma.asset.findUnique({
            where: { id: identifier },
            include: { vehicle: true, user: true },
        });
    } else {
        // Try finding by sticker code first
        const sticker = await prisma.sticker.findUnique({
            where: { code: identifier },
            include: { asset: { include: { user: true, vehicle: true } } }
        });

        if (sticker && sticker.asset) {
            asset = sticker.asset;
        } else {
            // Fallback to vehicle registration number
            const vehicle = await prisma.vehicle.findUnique({
                where: { registrationNumber: identifier },
                include: { asset: { include: { user: true } } },
            });
            if (vehicle) {
                asset = vehicle.asset;
                // Attach vehicle to asset object to match the structure
                (asset as any).vehicle = vehicle;
            }
        }
    }

    if (!asset) {
        throw new AppError("Asset not found", 404);
    }

    return {
        id: asset.id,
        type: asset.type,
        registrationNumber: asset.vehicle?.registrationNumber || null,
        allowCalls: asset.allowCalls,
        allowMessages: asset.allowMessages,
        allowEmergencyAlerts: asset.allowEmergencyAlerts,
    };
};

const triggerAlert = async (identifier: string, alertType: string, method: string) => {
    // 1. Fetch asset to get the owner and permissions
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

    let asset: any;
    if (isUUID) {
        asset = await prisma.asset.findUnique({
            where: { id: identifier },
            include: { user: true, vehicle: true },
        });
    } else {
        const sticker = await prisma.sticker.findUnique({
            where: { code: identifier },
            include: { asset: { include: { user: true, vehicle: true } } }
        });

        if (sticker && sticker.asset) {
            asset = sticker.asset;
        } else {
            const vehicle = await prisma.vehicle.findUnique({
                where: { registrationNumber: identifier },
                include: { asset: { include: { user: true } } },
            });
            if (vehicle) {
                asset = vehicle.asset;
                (asset as any).vehicle = vehicle;
            }
        }
    }

    if (!asset) throw new AppError("Asset not found", 404);

    if (method === "whatsapp" || method === "phone") {
        if (!asset.allowMessages && method === "whatsapp") {
            throw new AppError("Owner has disabled anonymous messages", 403);
        }
        if (!asset.allowCalls && method === "phone") {
            throw new AppError("Owner has disabled anonymous calls", 403);
        }

        // For now, if it's "whatsapp" (which we use for SMS in our background worker), we send an SMS to the owner
        if (method === "whatsapp") {
            const ownerPhone = asset.user.phoneNumber;
            if (!ownerPhone) {
                throw new AppError("Owner does not have a registered phone number", 400);
            }

            const plateOrId = asset.vehicle?.registrationNumber ? `(Plate: ${asset.vehicle.registrationNumber})` : `("${asset.name || asset.type.toLowerCase()}")`;
            const message = `PakLink Alert: Someone has reported an issue regarding your asset ${plateOrId}. Issue: ${alertType}.`;

            smsWorker.enqueue({
                phoneNumber: ownerPhone,
                message,
            });

            return { success: true, message: "Alert queued to owner" };
        } else {
            // For phone calls, we'll just return a success for now since we're keeping the button but implementing it later
            return { success: true, message: "Call initiated (Placeholder)" };
        }
    } else if (method === "emergency") {
        // Find owner's emergency contacts
        const contacts = await prisma.contact.findMany({
            where: { userId: asset.userId, isEmergency: true }
        });

        if (contacts.length === 0) {
            throw new AppError("Owner has no emergency contacts configured", 400);
        }

        const plateOrId = asset.vehicle?.registrationNumber ? ` (Plate: ${asset.vehicle.registrationNumber})` : "";
        const assetName = asset.name || asset.type.toLowerCase();
        const ownerName = asset.user.displayName || "a PakLink user";

        const jobs = contacts.map(c => {
            const reversedRelation = reverseRelation(c.relationship || "");
            const relationText = reversedRelation ? `your ${reversedRelation}, ` : "";
            const message = `🚨 PakLink EMERGENCY 🚨\nHi ${c.name}, someone reported a ${alertType} issue for an asset "${assetName}"${plateOrId} belonging to ${relationText}${ownerName}. Please try to reach them immediately!`;
            return {
                phoneNumber: c.phoneNumber,
                message,
            };
        });

        smsWorker.enqueueBatch(jobs);

        return { success: true, message: `Emergency alert queued to ${jobs.length} contacts` };
    }

    throw new AppError("Invalid contact method", 400);
};

export default {
    getAssetPublicDetails,
    triggerAlert,
};
