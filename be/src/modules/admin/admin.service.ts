import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { webAppLink } from "../../config/urls.js";
import { AppError } from "../../utils/AppError.js";
import pushService from "../push/push.service.js";
import { smsWorker } from "../sms/sms.service.js";
import { addDays, startOfPakistanDay } from "../../config/locale.js";
import { countOpenIncidents, getActivityFeed, getDailyActivity, getLiveEventCounts, getPlatformSnapshot } from "./admin.activity.js";

const getStats = async () => {
    const totalUsers = await prisma.user.count();
    const totalOrders = await prisma.order.count();
    const totalAssets = await prisma.asset.count();
    const pendingQueries = await prisma.supportQuery.count({ where: { status: "OPEN" } });

    // Revenue is money received: pending orders (unpaid cards, uncollected cash) do not count.
    const paidOrders = await prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: { status: { in: ["PAID", "PROCESSING", "COMPLETED"] } },
    });
    const revenue = paidOrders._sum.totalAmount ?? 0;

    return { totalUsers, totalOrders, totalAssets, pendingQueries, revenue };
};

const RECENT_ORDERS_LIMIT = 12;
const PAID_ORDER_STATUSES = ["PAID", "PROCESSING", "COMPLETED"] as const;

/** Everything the admin home page shows, with "today" in Pakistan time. */
const getOverview = async () => {
    const today = startOfPakistanDay();
    const yesterday = addDays(today, -1);
    const tomorrow = addDays(today, 1);
    const isToday = { gte: today, lt: tomorrow };
    const isYesterday = { gte: yesterday, lt: today };

    const [
        ordersToday,
        ordersYesterday,
        paidToday,
        newUsersToday,
        newUsersYesterday,
        cashOrdersAwaiting,
        eventsAwaiting,
        openQueries,
        eventsLiveToday,
        recentOrders,
        days,
        liveEvents,
        feed,
        openIncidents,
        platform,
    ] = await Promise.all([
        prisma.order.count({ where: { createdAt: isToday } }),
        prisma.order.count({ where: { createdAt: isYesterday } }),
        prisma.order.aggregate({
            _sum: { totalAmount: true },
            _count: true,
            where: { createdAt: isToday, status: { in: [...PAID_ORDER_STATUSES] } },
        }),
        prisma.user.count({ where: { createdAt: isToday } }),
        prisma.user.count({ where: { createdAt: isYesterday } }),
        prisma.order.count({ where: { paymentMethod: "COD", status: "PENDING" } }),
        prisma.event.count({ where: { paymentStatus: "MANUAL_VERIFICATION" } }),
        prisma.supportQuery.count({ where: { status: "OPEN" } }),
        prisma.event.count({ where: { status: { in: ["UPCOMING", "ACTIVE"] }, startsAt: { lt: tomorrow }, endsAt: { gte: today } } }),
        prisma.order.findMany({
            orderBy: { createdAt: "desc" },
            take: RECENT_ORDERS_LIMIT,
            select: {
                id: true,
                plan: true,
                quantity: true,
                totalAmount: true,
                status: true,
                paymentMethod: true,
                deliveryAddress: true,
                createdAt: true,
                user: { select: { displayName: true, phoneNumber: true } },
            },
        }),
        getDailyActivity(),
        getLiveEventCounts(),
        getActivityFeed(),
        countOpenIncidents(),
        getPlatformSnapshot(),
    ]);

    return {
        today: {
            orders: ordersToday,
            ordersYesterday,
            paidOrders: paidToday._count,
            revenue: paidToday._sum.totalAmount ?? 0,
            newUsers: newUsersToday,
            newUsersYesterday,
            eventsLive: eventsLiveToday,
        },
        awaitingReview: {
            cashOrders: cashOrdersAwaiting,
            events: eventsAwaiting,
            queries: openQueries,
            incidents: openIncidents,
        },
        activity: { days, liveEvents },
        platform,
        feed,
        recentOrders,
    };
};

const getUsers = async () => {
    return prisma.user.findMany({
        select: {
            id: true,
            displayName: true,
            phoneNumber: true,
            systemRole: true,
            createdAt: true,
            _count: { select: { assets: true, orders: true } }
        },
        orderBy: { createdAt: 'desc' }
    });
};

const getOrders = async () => {
    return prisma.order.findMany({
        include: {
            user: { select: { displayName: true, phoneNumber: true } }
        },
        orderBy: { createdAt: 'desc' }
    });
};

const ORDER_PRINT_INCLUDE = {
    user: { select: { displayName: true, phoneNumber: true } },
    stickers: { select: { id: true, code: true, plan: true }, orderBy: { code: "asc" as const } },
} as const;

/** One order as the print sheet needs it: its details plus each sticker with the link its QR must carry. */
const toPrintout = ({ stickers, ...summary }: Prisma.OrderGetPayload<{ include: typeof ORDER_PRINT_INCLUDE }>) => ({
    order: summary,
    stickers: stickers.map((sticker) => ({ ...sticker, scanUrl: webAppLink(`/scan/${sticker.code}`) })),
});

/**
 * The stickers an order issued, with the link each QR code must carry, for printing and posting.
 * The link is built from WEB_APP_URL (never from the admin's own origin) so a printed code
 * always opens the public site.
 */
const getOrderStickers = async (orderId: string) => {
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: ORDER_PRINT_INCLUDE });
    if (!order) {
        throw new AppError("Order not found", 404);
    }
    return toPrintout(order);
};

const MAX_BULK_ORDERS = 50;

/** Several orders at once for one combined print run, in the order requested. Unknown ids are an error, not silently skipped. */
const getBulkOrderStickers = async (orderIds: string[]) => {
    const ids = [...new Set(orderIds)];
    if (ids.length === 0 || ids.length > MAX_BULK_ORDERS) {
        throw new AppError(`Choose between 1 and ${MAX_BULK_ORDERS} orders`, 400);
    }
    const orders = await prisma.order.findMany({ where: { id: { in: ids } }, include: ORDER_PRINT_INCLUDE });
    if (orders.length !== ids.length) {
        throw new AppError("One or more orders were not found", 404);
    }
    const byId = new Map(orders.map((order) => [order.id, order]));
    return { orders: ids.map((id) => toPrintout(byId.get(id)!)) };
};

const getQueries = async () => {
    return prisma.supportQuery.findMany({
        orderBy: { createdAt: 'desc' }
    });
};

/** Closes a query, optionally with a written answer; a signed-in user is told and reads the answer in the app. */
const resolveQuery = async (queryId: string, reply?: string) => {
    const query = await prisma.supportQuery.update({
        where: { id: queryId },
        data: { status: "RESOLVED", ...(reply ? { reply, repliedAt: new Date() } : {}) },
    });
    if (query.userId) {
        pushService
            .sendPushToUser(query.userId, { title: "PakLink Support replied", body: reply ? reply.slice(0, 120) : `Your request "${query.subject}" was resolved.`, url: "/dashboard/support", tag: "support-reply" })
            .catch((error) => console.error("[support] could not push the reply", error));
        if (query.phoneNumber && reply) {
            smsWorker.enqueue({ phoneNumber: query.phoneNumber, message: `PakLink Support replied to "${query.subject}": ${reply.slice(0, 300)}` });
        }
    }
    return query;
};

export default {
    getOrderStickers,
    getBulkOrderStickers,
    getStats,
    getOverview,
    getUsers,
    getOrders,
    getQueries,
    resolveQuery
};
