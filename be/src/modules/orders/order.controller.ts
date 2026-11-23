import type { Request, Response } from "express";
import { z } from "zod";
import orderService from "./order.service.js";
import { AppError } from "../../utils/AppError.js";

// Each confirmed order provisions one sticker row per unit, so the size is capped.
const MAX_STICKERS_PER_ORDER = 20;

const createOrderSchema = z.object({
    plan: z.enum(["SIMPLE", "PRO", "PREMIUM", "FAMILY"]),
    quantity: z.number().int().positive().max(MAX_STICKERS_PER_ORDER),
    deliveryAddress: z.string().min(1, "Delivery address is required"),
    paymentMethod: z.enum(["STRIPE", "COD"]),
    design: z.enum(["CLASSIC", "TEAL", "MIDNIGHT"]).default("CLASSIC"),
});

const createOrder = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid input", 400);
    }
    const { plan, quantity, deliveryAddress, paymentMethod, design } = parsed.data;
    
    try {
        const result = await orderService.createOrder(userId, plan, quantity, deliveryAddress, paymentMethod, design);
        res.status(201).json(result);
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError(error.message || "Failed to create order", 400);
    }
};

const confirmPayment = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const id = req.params.id as string;
    
    try {
        const result = await orderService.confirmPayment(id, userId);
        res.status(200).json(result);
    } catch (error: any) {
        if (error instanceof AppError) throw error;
        throw new AppError(error.message || "Failed to confirm payment", 400);
    }
};

const cancelOrder = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);
    const order = await orderService.cancelOrder(req.params.id as string, userId);
    res.status(200).json({ order });
};

const getUserOrders = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const orders = await orderService.getUserOrders(userId);
    res.status(200).json({ orders });
};

export default {
    createOrder,
    confirmPayment,
    cancelOrder,
    getUserOrders,
};
