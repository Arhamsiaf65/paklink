import { prisma } from "../../lib/prisma.js";
import { addDays, pakistanDayKey, startOfPakistanDay } from "../../config/locale.js";

/**
 * Data behind the admin overview's "Platform activity" and "Recent activity" panels.
 * Periods are Pakistani calendar days; 60 days of history lets the page compare the
 * last 30 days with the 30 before them.
 */
export const TREND_DAYS = 60;
const FEED_LIMIT = 10;
const FEED_PER_SOURCE = 6;
const PAID_STATUSES = ["PAID", "PROCESSING", "COMPLETED"];

export interface DailyActivity {
    /** Pakistani calendar day, "YYYY-MM-DD"; oldest first, today last. */
    date: string;
    orders: number;
    /** Orders placed that day that have since been paid. */
    paidOrders: number;
    /** Money from paid orders placed that day. */
    revenue: number;
    newUsers: number;
    /** Events running at any point that day. */
    liveEvents: number;
}

interface DayCountRow {
    day: string;
    count: number;
    paid: number | null;
    revenue: number | null;
}

/** One row per day for the last TREND_DAYS days, with zero-filled gaps, grouped in SQL so it scales with traffic. */
export async function getDailyActivity(): Promise<DailyActivity[]> {
    const firstDay = addDays(startOfPakistanDay(), -(TREND_DAYS - 1));

    const tomorrow = addDays(startOfPakistanDay(), 1);
    const [orderRows, userRows, events] = await Promise.all([
        prisma.$queryRaw<DayCountRow[]>`
            SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD') AS day,
                   count(*)::int AS count,
                   (count(*) FILTER (WHERE status::text = ANY(${PAID_STATUSES})))::int AS paid,
                   coalesce(sum(CASE WHEN status::text = ANY(${PAID_STATUSES}) THEN "totalAmount" ELSE 0 END), 0)::float AS revenue
            FROM "Order"
            WHERE "createdAt" >= ${firstDay}
            GROUP BY 1`,
        prisma.$queryRaw<DayCountRow[]>`
            SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD') AS day,
                   count(*)::int AS count,
                   NULL::int AS paid,
                   NULL::float AS revenue
            FROM "User"
            WHERE "createdAt" >= ${firstDay}
            GROUP BY 1`,
        // Events are few compared with orders and users, so their day-by-day overlap is counted here.
        prisma.event.findMany({
            where: { status: { notIn: ["DRAFT", "CANCELLED"] }, startsAt: { lt: tomorrow }, endsAt: { gte: firstDay } },
            select: { startsAt: true, endsAt: true },
        }),
    ]);

    const ordersByDay = new Map(orderRows.map((row) => [row.day, row]));
    const usersByDay = new Map(userRows.map((row) => [row.day, row.count]));

    return Array.from({ length: TREND_DAYS }, (_, index) => {
        const dayStart = addDays(firstDay, index);
        const dayEnd = addDays(dayStart, 1);
        const date = pakistanDayKey(dayStart);
        const orders = ordersByDay.get(date);
        return {
            date,
            orders: orders?.count ?? 0,
            paidOrders: orders?.paid ?? 0,
            revenue: orders?.revenue ?? 0,
            newUsers: usersByDay.get(date) ?? 0,
            liveEvents: events.filter((event) => event.startsAt < dayEnd && event.endsAt >= dayStart).length,
        };
    });
}

export interface LiveEventCounts {
    today: number;
    yesterday: number;
    last7Days: number;
    previous7Days: number;
    last30Days: number;
    previous30Days: number;
}

/** Events that were running at any point in each period (drafts and cancelled events never ran). */
export async function getLiveEventCounts(): Promise<LiveEventCounts> {
    const today = startOfPakistanDay();
    const tomorrow = addDays(today, 1);
    const runningBetween = (from: Date, to: Date) =>
        prisma.event.count({ where: { status: { notIn: ["DRAFT", "CANCELLED"] }, startsAt: { lt: to }, endsAt: { gte: from } } });

    const [todayCount, yesterday, last7Days, previous7Days, last30Days, previous30Days] = await Promise.all([
        runningBetween(today, tomorrow),
        runningBetween(addDays(today, -1), today),
        runningBetween(addDays(today, -6), tomorrow),
        runningBetween(addDays(today, -13), addDays(today, -6)),
        runningBetween(addDays(today, -29), tomorrow),
        runningBetween(addDays(today, -59), addDays(today, -29)),
    ]);
    return { today: todayCount, yesterday, last7Days, previous7Days, last30Days, previous30Days };
}

export type ActivityKind = "ORDER_PLACED" | "DRIVER_JOINED" | "EVENT_CREATED" | "QUERY_RECEIVED" | "INCIDENT_REPORTED";

export interface ActivityItem {
    id: string;
    kind: ActivityKind;
    title: string;
    detail: string;
    at: Date;
}

const shortId = (id: string) => id.slice(0, 6).toUpperCase();
const titleCase = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();

/** The latest happenings across the platform, newest first: orders, sign-ups, events, queries and incidents. */
export async function getActivityFeed(): Promise<ActivityItem[]> {
    const latest = { orderBy: { createdAt: "desc" as const }, take: FEED_PER_SOURCE };

    const [orders, users, events, queries, incidents] = await Promise.all([
        prisma.order.findMany({ ...latest, select: { id: true, plan: true, quantity: true, totalAmount: true, paymentMethod: true, createdAt: true, user: { select: { displayName: true } } } }),
        prisma.user.findMany({ ...latest, select: { id: true, displayName: true, userName: true, createdAt: true } }),
        prisma.event.findMany({ ...latest, select: { id: true, name: true, createdAt: true, organization: { select: { name: true } } } }),
        prisma.supportQuery.findMany({ ...latest, select: { id: true, subject: true, name: true, createdAt: true } }),
        prisma.eventIncident.findMany({ ...latest, select: { id: true, category: true, status: true, createdAt: true, event: { select: { name: true } } } }),
    ]);

    const items: ActivityItem[] = [
        ...orders.map((order) => ({
            id: `order-${order.id}`,
            kind: "ORDER_PLACED" as const,
            title: "New order placed",
            detail: `#${shortId(order.id)} · ${titleCase(order.plan)} × ${order.quantity} · Rs ${order.totalAmount.toLocaleString("en-PK")} ${order.paymentMethod === "COD" ? "cash" : "card"} · ${order.user.displayName}`,
            at: order.createdAt,
        })),
        ...users.map((user) => ({
            id: `user-${user.id}`,
            kind: "DRIVER_JOINED" as const,
            title: "Driver registered",
            detail: `${user.displayName} · @${user.userName}`,
            at: user.createdAt,
        })),
        ...events.map((event) => ({
            id: `event-${event.id}`,
            kind: "EVENT_CREATED" as const,
            title: "Event created",
            detail: `${event.name} · ${event.organization.name}`,
            at: event.createdAt,
        })),
        ...queries.map((query) => ({
            id: `query-${query.id}`,
            kind: "QUERY_RECEIVED" as const,
            title: "Support query",
            detail: `${query.subject} · ${query.name}`,
            at: query.createdAt,
        })),
        ...incidents.map((incident) => ({
            id: `incident-${incident.id}`,
            kind: "INCIDENT_REPORTED" as const,
            title: "Incident reported",
            detail: `${titleCase(incident.category.replace(/_/g, " "))} · ${incident.event.name} · ${titleCase(incident.status.replace(/_/g, " "))}`,
            at: incident.createdAt,
        })),
    ];

    return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, FEED_LIMIT);
}

/** Incidents still waiting on someone: reported, driver notified, or escalated to security. */
export const countOpenIncidents = () =>
    prisma.eventIncident.count({ where: { status: { in: ["OPEN", "DRIVER_NOTIFIED", "ESCALATED"] } } });

export interface PlatformSnapshot {
    /** Everything since launch, for the "All time" period. */
    totals: { orders: number; paidOrders: number; revenue: number; users: number; events: number };
    drivers: number;
    vehicles: number;
    activeStickers: number;
    organisations: number;
    upcomingEvents: number;
    ordersByStatus: { pending: number; paid: number; processing: number; completed: number };
}

/** Counts of what exists on the platform right now, plus all-time totals. */
export async function getPlatformSnapshot(): Promise<PlatformSnapshot> {
    const now = new Date();
    const ranEvents = { status: { notIn: ["DRAFT" as const, "CANCELLED" as const] } };

    const [orderGroups, paidRevenue, users, events, vehicles, activeStickers, organisations, upcomingEvents] = await Promise.all([
        prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
        prisma.order.aggregate({ _sum: { totalAmount: true }, where: { status: { in: ["PAID", "PROCESSING", "COMPLETED"] } } }),
        prisma.user.count(),
        prisma.event.count({ where: ranEvents }),
        prisma.vehicle.count(),
        prisma.sticker.count({ where: { status: "ACTIVE" } }),
        prisma.organization.count(),
        prisma.event.count({ where: { ...ranEvents, startsAt: { gt: now } } }),
    ]);

    const byStatus = Object.fromEntries(orderGroups.map((group) => [group.status, group._count._all])) as Partial<Record<string, number>>;
    const ordersByStatus = {
        pending: byStatus.PENDING ?? 0,
        paid: byStatus.PAID ?? 0,
        processing: byStatus.PROCESSING ?? 0,
        completed: byStatus.COMPLETED ?? 0,
    };
    const totalOrders = ordersByStatus.pending + ordersByStatus.paid + ordersByStatus.processing + ordersByStatus.completed;

    return {
        totals: {
            orders: totalOrders,
            paidOrders: totalOrders - ordersByStatus.pending,
            revenue: paidRevenue._sum.totalAmount ?? 0,
            users,
            events,
        },
        drivers: users,
        vehicles,
        activeStickers,
        organisations,
        upcomingEvents,
        ordersByStatus,
    };
}
