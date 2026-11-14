import { prisma } from "../../../lib/prisma.js";
import { normalizeSlotLabel } from "../../events/parking.layout.js";
import { plateKeyOf } from "../../events/plate.util.js";

/**
 * What the Copilot may know about one event. Every method is scoped to a single event and returns only
 * fields that are safe to hand to a hosted model: never a driver's phone number or any other contact detail.
 */
export interface EventSnapshot {
    name: string;
    startsAt: Date;
    endsAt: Date;
    status: string;
}

export interface EventStatsData {
    capacity: number;
    occupied: number;
    totalEntries: number;
    exited: number;
    vipsExpected: number;
    unverifiedContacts: number;
    incidents: { total: number; open: number; escalated: number; resolved: number };
}

export interface IncidentData {
    id: string;
    severity: string;
    status: string;
    category: string;
    plate: string;
    slot: string | null;
    /** Written by a member of the public: untrusted. */
    description: string;
    createdAt: Date;
}

export interface VehicleData {
    plate: string;
    status: string;
    slot: string | null;
    enteredAt: Date | null;
    exitedAt: Date | null;
}

export interface ActivityData {
    plate: string;
    action: "entered" | "left";
    slot: string | null;
    at: Date;
}

export interface CopilotData {
    event(): Promise<EventSnapshot | null>;
    stats(): Promise<EventStatsData>;
    openIncidents(limit: number): Promise<IncidentData[]>;
    findVehicles(query: string, limit: number): Promise<VehicleData[]>;
    entriesSince(since: Date): Promise<Date[]>;
    recentActivity(limit: number): Promise<ActivityData[]>;
}

const CLOSED_INCIDENT_STATUSES = ["RESOLVED", "CANCELLED"] as const;

export const prismaCopilotData = (eventId: string): CopilotData => ({
    async event() {
        return prisma.event.findUnique({ where: { id: eventId }, select: { name: true, startsAt: true, endsAt: true, status: true } });
    },

    async stats() {
        const [capacity, occupied, totalEntries, exited, vipsExpected, unverifiedContacts, total, resolved, escalated, closed] = await Promise.all([
            prisma.parkingSlot.count({ where: { eventId } }),
            prisma.eventVehicle.count({ where: { eventId, entryStatus: "ENTERED" } }),
            prisma.eventVehicle.count({ where: { eventId, entryStatus: { in: ["ENTERED", "EXITED"] } } }),
            prisma.eventVehicle.count({ where: { eventId, entryStatus: "EXITED" } }),
            prisma.eventVehicle.count({ where: { eventId, entryStatus: "EXPECTED" } }),
            prisma.eventVehicle.count({ where: { eventId, entryStatus: "ENTERED", contactVerifiedAt: null } }),
            prisma.eventIncident.count({ where: { eventId } }),
            prisma.eventIncident.count({ where: { eventId, status: "RESOLVED" } }),
            prisma.eventIncident.count({ where: { eventId, status: "ESCALATED" } }),
            prisma.eventIncident.count({ where: { eventId, status: { in: [...CLOSED_INCIDENT_STATUSES] } } }),
        ]);
        return { capacity, occupied, totalEntries, exited, vipsExpected, unverifiedContacts, incidents: { total, open: total - closed, escalated, resolved } };
    },

    async openIncidents(limit) {
        const rows = await prisma.eventIncident.findMany({
            where: { eventId, status: { notIn: [...CLOSED_INCIDENT_STATUSES] } },
            orderBy: { createdAt: "desc" },
            take: limit,
            select: {
                id: true,
                severity: true,
                status: true,
                category: true,
                description: true,
                createdAt: true,
                eventVehicle: { select: { plateNumber: true, slot: { select: { label: true } } } },
            },
        });
        return rows.map((row) => ({
            id: row.id,
            severity: row.severity,
            status: row.status,
            category: row.category,
            plate: row.eventVehicle.plateNumber,
            slot: row.eventVehicle.slot?.label ?? null,
            description: row.description,
            createdAt: row.createdAt,
        }));
    },

    async findVehicles(query, limit) {
        const slotLabel = normalizeSlotLabel(query);
        const plateKey = plateKeyOf(query);
        const rows = await prisma.eventVehicle.findMany({
            where: {
                eventId,
                OR: [...(slotLabel ? [{ slot: { is: { label: slotLabel } } }] : []), ...(plateKey ? [{ plateKey: { contains: plateKey } }] : [])],
            },
            orderBy: { createdAt: "desc" },
            take: limit,
            select: { plateNumber: true, entryStatus: true, entryTime: true, exitTime: true, slot: { select: { label: true } } },
        });
        return rows.map((row) => ({ plate: row.plateNumber, status: row.entryStatus, slot: row.slot?.label ?? null, enteredAt: row.entryTime, exitedAt: row.exitTime }));
    },

    async entriesSince(since) {
        const rows = await prisma.eventVehicle.findMany({ where: { eventId, entryTime: { gte: since } }, select: { entryTime: true } });
        return rows.flatMap((row) => (row.entryTime ? [row.entryTime] : []));
    },

    async recentActivity(limit) {
        const rows = await prisma.eventVehicle.findMany({
            where: { eventId, OR: [{ entryTime: { not: null } }, { exitTime: { not: null } }] },
            orderBy: { updatedAt: "desc" },
            take: limit,
            select: { plateNumber: true, entryTime: true, exitTime: true, slot: { select: { label: true } } },
        });
        // A car that has left is reported as leaving; one that is still inside as entering.
        return rows.flatMap((row) => {
            const at = row.exitTime ?? row.entryTime;
            return at ? [{ plate: row.plateNumber, action: row.exitTime ? ("left" as const) : ("entered" as const), slot: row.slot?.label ?? null, at }] : [];
        });
    },
});
