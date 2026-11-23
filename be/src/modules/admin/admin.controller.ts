import type { Request, Response } from "express";
import adminService from "./admin.service.js";
import orderService from "../orders/order.service.js";
import fulfilmentService from "../orders/order.fulfilment.service.js";
import { z } from "zod";
import { AppError } from "../../utils/AppError.js";

const getStats = async (req: Request, res: Response) => {
    try {
        const stats = await adminService.getStats();
        res.json(stats);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to fetch stats" });
    }
};

const getOverview = async (_req: Request, res: Response) => {
    res.json(await adminService.getOverview());
};

const getUsers = async (req: Request, res: Response) => {
    try {
        const users = await adminService.getUsers();
        res.json(users);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to fetch users" });
    }
};

const getOrders = async (req: Request, res: Response) => {
    try {
        const orders = await adminService.getOrders();
        res.json(orders);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to fetch orders" });
    }
};

const getOrderStickers = async (req: Request, res: Response) => {
    res.json(await adminService.getOrderStickers(req.params.id as string));
};

const getQueries = async (req: Request, res: Response) => {
    try {
        const queries = await adminService.getQueries();
        res.json(queries);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to fetch queries" });
    }
};

const resolveQuery = async (req: Request, res: Response) => {
    try {
        const queryId = req.params.id as string;
        const reply = typeof req.body?.reply === "string" ? req.body.reply.trim().slice(0, 2000) : undefined;
        const query = await adminService.resolveQuery(queryId, reply || undefined);
        res.json(query);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to resolve query" });
    }
};

const confirmCashOrder = async (req: Request, res: Response) => {
    const order = await orderService.confirmCashOnDeliveryOrder(req.params.id as string);
    res.json({ message: "Cash payment confirmed, stickers generated.", order });
};

const bulkOrdersSchema = z.object({ orderIds: z.array(z.string().uuid()).min(1).max(50) });

const getBulkOrderStickers = async (req: Request, res: Response) => {
    const parsed = bulkOrdersSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Choose between 1 and 50 orders", 400);
    res.json(await adminService.getBulkOrderStickers(parsed.data.orderIds));
};

const markOrdersPrinted = async (req: Request, res: Response) => {
    const parsed = bulkOrdersSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Choose between 1 and 50 orders", 400);
    res.json(await fulfilmentService.markManyPrinted(parsed.data.orderIds));
};

const dispatchSchema = z.object({
    courier: z.string().trim().min(1, "Courier is required").max(60),
    trackingNumber: z.string().trim().min(1, "Tracking number is required").max(60),
});

const markOrderPrinted = async (req: Request, res: Response) => {
    res.json(await fulfilmentService.markPrinted(req.params.id as string));
};

const dispatchOrder = async (req: Request, res: Response) => {
    const parsed = dispatchSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
    res.json(await fulfilmentService.dispatch(req.params.id as string, parsed.data));
};

const markOrderDelivered = async (req: Request, res: Response) => {
    res.json(await fulfilmentService.markDelivered(req.params.id as string));
};

export default {
    getBulkOrderStickers,
    markOrdersPrinted,
    markOrderPrinted,
    dispatchOrder,
    markOrderDelivered,
    getStats,
    getOverview,
    getUsers,
    getOrders,
    getOrderStickers,
    confirmCashOrder,
    getQueries,
    resolveQuery
};
