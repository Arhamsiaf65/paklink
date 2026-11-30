import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { AppError } from '../../utils/AppError.js';
import { capabilitiesOfRoles, resolveEventAccess } from './event.access.js';
import type { StaffRole } from '../../generated/prisma/client.js';

const requireUserId = (req: Request): string => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError('Unauthorized', 401);
    return userId;
};

/** What the signed-in user may do at one event, so the web app shows only the screens their role allows. */
export const getMyEventAccess = catchAsync(async (req: Request, res: Response) => {
    const userId = requireUserId(req);
    const access = await resolveEventAccess(userId, req.params.eventId as string);
    if (!access) throw new AppError('You do not have access to this event', 403);
    res.status(200).json({ status: 'success', data: { access } });
});

/**
 * The events the user works at as staff, and whether staff work is all they use PakLink for. A staff-only account
 * (no organisation, vehicle or order of its own) gets a minimal app: its duties and the screens of its role.
 */
export const getMyDuties = catchAsync(async (req: Request, res: Response) => {
    const userId = requireUserId(req);

    const [assignments, memberships, assets, orders] = await Promise.all([
        prisma.eventStaff.findMany({
            where: { userId, event: { status: { notIn: ['CANCELLED'] } } },
            select: { role: true, event: { select: { id: true, name: true, status: true, startsAt: true, endsAt: true } } },
            orderBy: { event: { startsAt: 'asc' } },
        }),
        prisma.organizationMember.count({ where: { userId } }),
        prisma.asset.count({ where: { userId } }),
        prisma.order.count({ where: { userId } }),
    ]);

    // One entry per event, with every role the person holds there merged into one set of capabilities.
    const byEvent = new Map<string, { event: (typeof assignments)[number]['event']; roles: StaffRole[] }>();
    for (const { role, event } of assignments) {
        const entry = byEvent.get(event.id) ?? { event, roles: [] };
        entry.roles.push(role);
        byEvent.set(event.id, entry);
    }
    const duties = [...byEvent.values()].map(({ event, roles }) => ({
        event,
        roles,
        capabilities: capabilitiesOfRoles(roles),
    }));

    res.status(200).json({
        status: 'success',
        data: { duties, staffOnly: duties.length > 0 && memberships === 0 && assets === 0 && orders === 0 },
    });
});
