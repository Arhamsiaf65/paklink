import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { AppError } from '../../utils/AppError.js';
import type { StaffRole } from '../../generated/prisma/client.js';

/**
 * What a caller wants to do with an event.
 *  - view:      read the event dashboard
 *  - manage:    staff and other organizer-only administration
 *  - gate:      admit cars at the gate (entry, codes, space assignment) and mark them out
 *  - exit:      find a car that is inside and mark it out; no admitting
 *  - incidents: read the incident feed (contains participant phone numbers)
 */
export type EventCapability = 'view' | 'manage' | 'gate' | 'exit' | 'incidents';

/** Who the caller is at this event: a member of the organising organisation, or one of its staff roles. */
export type EventAccessRole = 'OWNER' | StaffRole;

export interface EventAccess {
    role: EventAccessRole;
    capabilities: EventCapability[];
}

const ALL_CAPABILITIES: readonly EventCapability[] = ['view', 'manage', 'gate', 'exit', 'incidents'];

// Members of the event's organization may do everything; event staff get only what their role needs.
const STAFF_CAPABILITIES: Record<StaffRole, readonly EventCapability[]> = {
    ORGANIZER: ['view', 'gate', 'exit', 'incidents'],
    GATEKEEPER: ['view', 'gate', 'exit'],
    // A security guard watches the car park: finds cars, lets them out and handles reports, but never admits a car.
    SECURITY: ['view', 'exit', 'incidents'],
};

/** Pure: everything a set of staff roles may do (a person can hold more than one role at an event). */
export const capabilitiesOfRoles = (roles: readonly StaffRole[]): EventCapability[] =>
    ALL_CAPABILITIES.filter((capability) => roles.some((role) => STAFF_CAPABILITIES[role].includes(capability)));

/** Pure: the role shown for several staff roles at one event, the broadest first. */
const primaryRole = (roles: readonly StaffRole[]): StaffRole | null =>
    (['ORGANIZER', 'GATEKEEPER', 'SECURITY'] as const).find((role) => roles.includes(role)) ?? null;

/** What the user may do at this event, or null when they have no connection to it at all. */
export const resolveEventAccess = async (userId: string, eventId: string): Promise<EventAccess | null> => {
    const event = await prisma.event.findUnique({ where: { id: eventId }, select: { organizationId: true } });
    if (!event) throw new AppError('Event not found', 404);

    const membership = await prisma.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId: event.organizationId, userId } },
        select: { role: true },
    });
    if (membership) return { role: 'OWNER', capabilities: [...ALL_CAPABILITIES] };

    const roles = (await prisma.eventStaff.findMany({ where: { eventId, userId }, select: { role: true } })).map(({ role }) => role);
    const role = primaryRole(roles);
    return role ? { role, capabilities: capabilitiesOfRoles(roles) } : null;
};

export const canAccessEvent = async (userId: string, eventId: string, capability: EventCapability) =>
    (await resolveEventAccess(userId, eventId))?.capabilities.includes(capability) ?? false;

/**
 * Route guard for `/:eventId/...` endpoints: the caller needs at least one of the listed capabilities.
 * Must run after `requireAuth`.
 */
export const requireEventAccess = (...anyOf: [EventCapability, ...EventCapability[]]) =>
    catchAsync(async (req: Request, _res: Response, next: NextFunction) => {
        const userId = req.user?.userId;
        if (!userId) {
            throw new AppError('Unauthorized', 401);
        }

        const { eventId } = req.params;
        if (!eventId || Array.isArray(eventId)) {
            throw new AppError('Event ID is required', 400);
        }

        const access = await resolveEventAccess(userId, eventId);
        if (!access || !anyOf.some((capability) => access.capabilities.includes(capability))) {
            throw new AppError('You do not have access to this event', 403);
        }
        next();
    });
