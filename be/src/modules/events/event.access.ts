import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { AppError } from '../../utils/AppError.js';
import type { StaffRole } from '../../generated/prisma/client.js';

/**
 * What a caller wants to do with an event.
 *  - view:      read the event dashboard
 *  - manage:    staff and other organizer-only administration
 *  - gate:      vehicle registration and gate check-in
 *  - incidents: read the incident feed (contains participant phone numbers)
 */
export type EventCapability = 'view' | 'manage' | 'gate' | 'incidents';

// Members of the event's organization may do everything; event staff get only what their role needs.
const STAFF_CAPABILITIES: Record<StaffRole, ReadonlySet<EventCapability>> = {
    ORGANIZER: new Set<EventCapability>(['view', 'gate', 'incidents']),
    GATEKEEPER: new Set<EventCapability>(['view', 'gate']),
    SECURITY: new Set<EventCapability>(['view', 'incidents']),
};

export const canAccessEvent = async (userId: string, eventId: string, capability: EventCapability) => {
    const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { organizationId: true },
    });
    if (!event) {
        throw new AppError('Event not found', 404);
    }

    const membership = await prisma.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId: event.organizationId, userId } },
        select: { role: true },
    });
    if (membership) return true;

    const staffAssignments = await prisma.eventStaff.findMany({
        where: { eventId, userId },
        select: { role: true },
    });
    return staffAssignments.some(({ role }) => STAFF_CAPABILITIES[role].has(capability));
};

/** Route guard for `/:eventId/...` endpoints. Must run after `requireAuth`. */
export const requireEventAccess = (capability: EventCapability) =>
    catchAsync(async (req: Request, _res: Response, next: NextFunction) => {
        const userId = req.user?.userId;
        if (!userId) {
            throw new AppError('Unauthorized', 401);
        }

        const { eventId } = req.params;
        if (!eventId || Array.isArray(eventId)) {
            throw new AppError('Event ID is required', 400);
        }

        if (!(await canAccessEvent(userId, eventId, capability))) {
            throw new AppError('You do not have access to this event', 403);
        }
        next();
    });
