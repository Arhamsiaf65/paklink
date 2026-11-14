import { prisma } from '../../lib/prisma.js';
import type { EventStatus } from '../../generated/prisma/client.js';

/**
 * Event lifecycle:
 *   DRAFT (awaiting payment) -> UPCOMING (paid/approved) -> ACTIVE (at startsAt) -> ENDED (at endsAt)
 * CANCELLED and DRAFT events never go live on their own; every other transition is driven by the clock.
 */

const CLOCK_DRIVEN_STATUSES: ReadonlySet<EventStatus> = new Set<EventStatus>(['UPCOMING', 'ACTIVE', 'ENDED']);

interface EventSchedule {
    status: EventStatus;
    startsAt: Date;
    endsAt: Date;
}

/**
 * The status an event should have at `now`. This is the source of truth for
 * time-sensitive checks (e.g. accepting incident reports), so they are exact to the
 * second instead of depending on when the background sync last ran.
 */
export const resolveEventStatus = (event: EventSchedule, now: Date = new Date()): EventStatus => {
    if (!CLOCK_DRIVEN_STATUSES.has(event.status)) return event.status;
    if (now >= event.endsAt) return 'ENDED';
    if (now >= event.startsAt) return 'ACTIVE';
    return 'UPCOMING';
};

export const isEventLive = (event: EventSchedule, now: Date = new Date()) =>
    resolveEventStatus(event, now) === 'ACTIVE';

/** Persists clock-driven transitions so dashboards and listings show the current status. */
export const syncEventStatuses = async (now: Date = new Date()) => {
    const [ended, activated] = await prisma.$transaction([
        prisma.event.updateMany({
            where: { status: { in: ['UPCOMING', 'ACTIVE'] }, endsAt: { lte: now } },
            data: { status: 'ENDED' },
        }),
        prisma.event.updateMany({
            where: { status: 'UPCOMING', startsAt: { lte: now }, endsAt: { gt: now } },
            data: { status: 'ACTIVE' },
        }),
    ]);
    // An ended event holds no parking: cars still recorded as inside keep their visit, but their spaces are freed.
    await prisma.eventVehicle.updateMany({ where: { slotId: { not: null }, event: { status: 'ENDED' } }, data: { slotId: null } });
    return { activated: activated.count, ended: ended.count };
};

const DEFAULT_SYNC_INTERVAL_MS = 30_000;

const resolveSyncInterval = (): number => {
    const raw = process.env.EVENT_STATUS_SYNC_INTERVAL_MS;
    if (raw === undefined) return DEFAULT_SYNC_INTERVAL_MS;
    const interval = Number(raw);
    if (!Number.isInteger(interval) || interval < 1000) {
        throw new Error(`EVENT_STATUS_SYNC_INTERVAL_MS must be an integer >= 1000, got "${raw}"`);
    }
    return interval;
};

/** Runs the sync immediately and then on an interval. Returns a function that stops it. */
export const startEventLifecycleScheduler = () => {
    const intervalMs = resolveSyncInterval();
    let running = false;

    const tick = async () => {
        if (running) return; // never overlap a slow sync with the next tick
        running = true;
        try {
            const { activated, ended } = await syncEventStatuses();
            if (activated || ended) {
                console.log(`[events] lifecycle sync: ${activated} activated, ${ended} ended`);
            }
        } catch (error) {
            console.error('[events] lifecycle sync failed:', error);
        } finally {
            running = false;
        }
    };

    void tick();
    const timer = setInterval(() => void tick(), intervalMs);
    timer.unref(); // the scheduler alone must not keep the process alive
    return () => clearInterval(timer);
};
