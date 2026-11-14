import type { Request, Response } from "express";
import adminService from "./admin.service.js";
import orderService from "../orders/order.service.js";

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
        const query = await adminService.resolveQuery(queryId);
        res.json(query);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to resolve query" });
    }
};

const confirmCashOrder = async (req: Request, res: Response) => {
    const order = await orderService.confirmCashOnDeliveryOrder(req.params.id as string);
    res.json({ message: "Cash payment confirmed, stickers generated.", order });
};

export default {
    getStats,
    getOverview,
    getUsers,
    getOrders,
    confirmCashOrder,
    getQueries,
    resolveQuery
};
