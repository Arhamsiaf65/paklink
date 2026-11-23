import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { addDays, startOfPakistanDay } from "../../config/locale.js";
import { ReportDocument, type Row } from "./report-document.js";

/** The reports an admin can download. Each is built from live data and returned as a finished PDF. */
export const REPORT_TYPES = ["summary", "orders", "fulfilment", "users", "events", "support"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export interface ReportPeriod {
    /** Inclusive start (start of a Pakistani day) or null for "from the beginning". */
    from: Date | null;
    /** Exclusive end (start of the day after the chosen last day) or null for "until now". */
    to: Date | null;
}

const money = (rupees: number) => `Rs ${Math.round(rupees).toLocaleString("en-PK")}`;
const dateFormat = new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric" });
const dateTimeFormat = new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const day = (date: Date) => dateFormat.format(date);
const dayTime = (date: Date) => dateTimeFormat.format(date);
const reference = (id: string) => `#${id.slice(0, 8).toUpperCase()}`;
const titleCase = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ");

/** "Parse YYYY-MM-DD as a Pakistani calendar day"; undefined or empty means open-ended. */
export const parseReportPeriod = (from?: string, to?: string): ReportPeriod => {
    const parseDay = (raw: string | undefined): Date | null => {
        if (!raw) return null;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new AppError("Dates must look like 2026-11-24", 400);
        const parsed = new Date(`${raw}T00:00:00+05:00`);
        if (Number.isNaN(parsed.getTime())) throw new AppError("That date does not exist", 400);
        return parsed;
    };
    const start = parseDay(from);
    const lastDay = parseDay(to);
    if (start && lastDay && lastDay < start) throw new AppError("The end date is before the start date", 400);
    return { from: start, to: lastDay ? addDays(startOfPakistanDay(lastDay), 1) : null };
};

const periodWhere = (period: ReportPeriod) => ({
    ...(period.from ? { gte: period.from } : {}),
    ...(period.to ? { lt: period.to } : {}),
});

const describePeriod = (period: ReportPeriod): string => {
    if (!period.from && !period.to) return "All time";
    const from = period.from ? day(period.from) : "the beginning";
    const to = period.to ? day(addDays(period.to, -1)) : "today";
    return `${from} to ${to}`;
};

const subtitleFor = (period: ReportPeriod | null) => `${period ? describePeriod(period) : "Current state"}  ·  Generated ${dayTime(new Date())}`;

const PAID_STATUSES = ["PAID", "PROCESSING", "COMPLETED"] as const;
const countBy = <T>(items: T[], key: (item: T) => string) => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};

const ordersReport = async (period: ReportPeriod) => {
    const orders = await prisma.order.findMany({
        where: { createdAt: periodWhere(period) },
        include: { user: { select: { displayName: true, phoneNumber: true } } },
        orderBy: { createdAt: "desc" },
    });
    const live = orders.filter((order) => order.status !== "CANCELLED");
    const paid = orders.filter((order) => (PAID_STATUSES as readonly string[]).includes(order.status));
    const revenue = paid.reduce((sum, order) => sum + order.totalAmount, 0);
    const cashDue = orders.filter((order) => order.paymentMethod === "COD" && order.status === "PENDING");

    const report = new ReportDocument("Orders and revenue", subtitleFor(period));
    report.figures([
        { label: "Orders placed", value: String(live.length) },
        { label: "Revenue received", value: money(revenue) },
        { label: "Stickers ordered", value: String(live.reduce((sum, order) => sum + order.quantity, 0)) },
        { label: "Cash to collect", value: money(cashDue.reduce((sum, order) => sum + order.totalAmount, 0)) },
        { label: "Paid orders", value: String(paid.length) },
        { label: "Average order", value: paid.length ? money(revenue / paid.length) : "Rs 0" },
        { label: "Cancelled", value: String(orders.length - live.length) },
        { label: "Cash orders", value: String(live.filter((order) => order.paymentMethod === "COD").length) },
    ]);

    report.section("By plan");
    const plans = ["SIMPLE", "PRO", "PREMIUM"] as const;
    report.table(
        [{ header: "Plan", width: 3 }, { header: "Orders", width: 2, align: "right" }, { header: "Stickers", width: 2, align: "right" }, { header: "Revenue received", width: 3, align: "right" }],
        plans.map((plan) => {
            const ofPlan = live.filter((order) => order.plan === plan);
            const paidOfPlan = ofPlan.filter((order) => (PAID_STATUSES as readonly string[]).includes(order.status));
            return [titleCase(plan), String(ofPlan.length), String(ofPlan.reduce((sum, order) => sum + order.quantity, 0)), money(paidOfPlan.reduce((sum, order) => sum + order.totalAmount, 0))];
        }),
    );

    report.section("By payment method and status");
    report.table(
        [{ header: "Breakdown", width: 4 }, { header: "Orders", width: 2, align: "right" }],
        [
            ...countBy(live, (order) => (order.paymentMethod === "STRIPE" ? "Paid by card" : "Cash on delivery")).map(([label, count]): Row => [label, String(count)]),
            ...countBy(orders, (order) => `Status: ${titleCase(order.status)}`).map(([label, count]): Row => [label, String(count)]),
        ],
    );

    report.section("All orders", `${orders.length} in this period, newest first.`);
    report.table(
        [
            { header: "Order", width: 1.6 },
            { header: "Date", width: 2 },
            { header: "Customer", width: 2.6 },
            { header: "Item", width: 2.2 },
            { header: "Payment", width: 1.6 },
            { header: "Status", width: 1.6 },
            { header: "Amount", width: 1.7, align: "right" },
        ],
        orders.map((order) => [reference(order.id), day(order.createdAt), order.user.displayName, `${order.quantity} × ${titleCase(order.plan)}`, order.paymentMethod === "STRIPE" ? "Card" : "Cash", titleCase(order.status), money(order.totalAmount)]),
    );
    return report.finish();
};

const fulfilmentReport = async () => {
    const orders = await prisma.order.findMany({
        where: { status: { not: "CANCELLED" }, fulfilment: { not: "DELIVERED" }, OR: [{ paymentMethod: "COD" }, { status: { not: "PENDING" } }] },
        include: { user: { select: { displayName: true, phoneNumber: true } } },
        orderBy: { createdAt: "asc" },
    });
    const stage = (name: string) => orders.filter((order) => order.fulfilment === name);

    const report = new ReportDocument("Sticker fulfilment", subtitleFor(null));
    report.figures([
        { label: "To print", value: String(stage("NEW").length) },
        { label: "Printed, to dispatch", value: String(stage("PRINTED").length) },
        { label: "On the way", value: String(stage("DISPATCHED").length) },
        { label: "Stickers in progress", value: String(orders.reduce((sum, order) => sum + order.quantity, 0)) },
    ]);
    report.paragraph("Orders that are paid, or cash-on-delivery, and have not reached the customer yet, oldest first. Cancelled and delivered orders are not listed.");
    report.table(
        [
            { header: "Order", width: 1.5 },
            { header: "Placed", width: 1.7 },
            { header: "Customer", width: 2.3 },
            { header: "Phone", width: 2 },
            { header: "Items", width: 1.8 },
            { header: "Stage", width: 1.6 },
            { header: "Courier · tracking", width: 2.6 },
        ],
        orders.map((order) => [reference(order.id), day(order.createdAt), order.user.displayName, order.user.phoneNumber, `${order.quantity} × ${titleCase(order.plan)}`, titleCase(order.fulfilment), order.trackingNumber ? `${order.courier ?? ""} · ${order.trackingNumber}` : "—"]),
        "Everything has been delivered.",
    );
    return report.finish();
};

const usersReport = async (period: ReportPeriod) => {
    const [totalUsers, totalVehicles, joined] = await Promise.all([
        prisma.user.count(),
        prisma.vehicle.count(),
        prisma.user.findMany({
            where: { createdAt: periodWhere(period) },
            select: { displayName: true, userName: true, phoneNumber: true, createdAt: true, _count: { select: { assets: true, orders: true } } },
            orderBy: { createdAt: "desc" },
        }),
    ]);
    const report = new ReportDocument("Users", subtitleFor(period));
    report.figures([
        { label: "New in this period", value: String(joined.length) },
        { label: "Total users", value: String(totalUsers) },
        { label: "Vehicles registered", value: String(totalVehicles) },
        { label: "With an order", value: String(joined.filter((user) => user._count.orders > 0).length) },
    ]);
    report.section("Users who joined", `${joined.length} in this period, newest first.`);
    report.table(
        [{ header: "Name", width: 2.6 }, { header: "Username", width: 2.2 }, { header: "Phone", width: 2.2 }, { header: "Joined", width: 1.8 }, { header: "Vehicles", width: 1.2, align: "right" }, { header: "Orders", width: 1.2, align: "right" }],
        joined.map((user) => [user.displayName, `@${user.userName}`, user.phoneNumber, day(user.createdAt), String(user._count.assets), String(user._count.orders)]),
    );
    return report.finish();
};

const eventsReport = async (period: ReportPeriod) => {
    const events = await prisma.event.findMany({
        where: { startsAt: periodWhere(period) },
        include: { organization: { select: { name: true } }, _count: { select: { vehicles: true, incidents: true } } },
        orderBy: { startsAt: "desc" },
    });
    const received = events.filter((event) => event.paymentStatus === "PAID");
    const report = new ReportDocument("Events", subtitleFor(period));
    report.figures([
        { label: "Events", value: String(events.length) },
        { label: "Fees received", value: money(received.reduce((sum, event) => sum + event.price, 0)) },
        { label: "Cars admitted", value: String(events.reduce((sum, event) => sum + event._count.vehicles, 0)) },
        { label: "Incidents reported", value: String(events.reduce((sum, event) => sum + event._count.incidents, 0)) },
    ]);
    report.section("Events starting in this period", "Newest first.");
    report.table(
        [{ header: "Event", width: 3 }, { header: "Organisation", width: 2.4 }, { header: "Starts", width: 1.8 }, { header: "Status", width: 1.4 }, { header: "Payment", width: 1.6 }, { header: "Spaces", width: 1, align: "right" }, { header: "Cars", width: 1, align: "right" }, { header: "Fee", width: 1.5, align: "right" }],
        events.map((event) => [event.name, event.organization.name, day(event.startsAt), titleCase(event.status), titleCase(event.paymentStatus), String(event.capacity), String(event._count.vehicles), money(event.price)]),
    );
    return report.finish();
};

const supportReport = async (period: ReportPeriod) => {
    const queries = await prisma.supportQuery.findMany({ where: { createdAt: periodWhere(period) }, orderBy: { createdAt: "desc" } });
    const open = queries.filter((query) => query.status === "OPEN");
    const report = new ReportDocument("Support requests", subtitleFor(period));
    report.figures([
        { label: "Requests", value: String(queries.length) },
        { label: "Open", value: String(open.length) },
        { label: "Resolved", value: String(queries.length - open.length) },
        { label: "From signed-in users", value: String(queries.filter((query) => query.userId).length) },
    ]);
    report.section("Requests", "Newest first.");
    report.table(
        [{ header: "Received", width: 1.8 }, { header: "From", width: 2.2 }, { header: "Contact", width: 2.2 }, { header: "Subject", width: 3.6 }, { header: "Status", width: 1.3 }],
        queries.map((query) => [day(query.createdAt), query.name, query.phoneNumber || query.email || "—", query.subject, titleCase(query.status)]),
    );
    return report.finish();
};

const summaryReport = async (period: ReportPeriod) => {
    const [users, vehicles, stickersByStatus, orders, events, queries] = await Promise.all([
        prisma.user.count({ where: { createdAt: periodWhere(period) } }),
        prisma.vehicle.count(),
        prisma.sticker.groupBy({ by: ["status"], _count: { _all: true } }),
        prisma.order.findMany({ where: { createdAt: periodWhere(period) }, select: { status: true, totalAmount: true } }),
        prisma.event.count({ where: { startsAt: periodWhere(period) } }),
        prisma.supportQuery.count({ where: { createdAt: periodWhere(period) } }),
    ]);
    const revenue = orders.filter((order) => (PAID_STATUSES as readonly string[]).includes(order.status)).reduce((sum, order) => sum + order.totalAmount, 0);
    const report = new ReportDocument("Platform summary", subtitleFor(period));
    report.figures([
        { label: "Revenue received", value: money(revenue) },
        { label: "Orders", value: String(orders.filter((order) => order.status !== "CANCELLED").length) },
        { label: "New users", value: String(users) },
        { label: "Events", value: String(events) },
        { label: "Support requests", value: String(queries) },
        { label: "Vehicles (all time)", value: String(vehicles) },
    ]);
    report.section("Stickers right now");
    report.table(
        [{ header: "Status", width: 4 }, { header: "Stickers", width: 2, align: "right" }],
        stickersByStatus.map((group): Row => [titleCase(group.status), String(group._count._all)]),
    );
    return report.finish();
};

export const REPORT_FILENAMES: Record<ReportType, string> = {
    summary: "platform-summary",
    orders: "orders-and-revenue",
    fulfilment: "sticker-fulfilment",
    users: "users",
    events: "events",
    support: "support-requests",
};

export const buildReport = (type: ReportType, period: ReportPeriod): Promise<Buffer> => {
    switch (type) {
        case "summary":
            return summaryReport(period);
        case "orders":
            return ordersReport(period);
        case "fulfilment":
            return fulfilmentReport();
        case "users":
            return usersReport(period);
        case "events":
            return eventsReport(period);
        case "support":
            return supportReport(period);
    }
};
