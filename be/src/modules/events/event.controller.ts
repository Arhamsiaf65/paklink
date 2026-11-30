import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { AppError } from '../../utils/AppError.js';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { isStripeConfigured } from '../../lib/stripe.js';
import { createEventCheckoutSession, confirmEventCheckout } from './event.payment.js';
import { z } from 'zod';
import { calculateEventPrice } from './event.pricing.js';
import { resolveEventStatus } from './event.lifecycle.js';
import { generateUniqueUserName } from '../auth/username.js';
import { pakistaniMobileSchema } from '../../utils/phone.js';
import { strongPasswordSchema } from '../../utils/password-policy.js';
import { buildSlots, countSlots, parkingLayoutSchema } from './parking.layout.js';

// Staff sign in through the normal user login, so the phone must pass the same format check.
const createEventStaffSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    phoneNumber: pakistaniMobileSchema,
    role: z.enum(['GATEKEEPER', 'SECURITY', 'ORGANIZER']),
    // Staff accounts follow the same password policy as everyone else.
    password: strongPasswordSchema,
});

// Unknown fields (e.g. client-supplied redirect URLs or organizationId) are stripped.
const createEventSchema = z
    .object({
        name: z.string().trim().min(2, 'Event name must be at least 2 characters').max(120),
        description: z.string().trim().max(2000).optional(),
        startsAt: z.coerce.date({ error: 'startsAt must be a valid date' }),
        endsAt: z.coerce.date({ error: 'endsAt must be a valid date' }),
        // The parking layout: its total number of spaces is the event's capacity (and drives the price).
        areas: parkingLayoutSchema,
        paymentMethod: z.enum(['STRIPE', 'COD'], { error: 'paymentMethod must be STRIPE or COD' }),
    })
    .refine((event) => event.endsAt > event.startsAt, { message: 'Event must end after it starts' });

/** The organization the user acts for; a personal one is created on their first event. */
const resolveOrganizationId = async (userId: string) => {
    const membership = await prisma.organizationMember.findFirst({ where: { userId } });
    if (membership) return membership.organizationId;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    const organization = await prisma.organization.create({
        data: {
            name: `${user?.displayName || 'User'}'s Organization`,
            members: { create: { userId, role: 'OWNER' } },
        },
    });
    return organization.id;
};

export const createEvent = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError('Unauthorized', 401);
    }

    // Validate before any writes (an organization may be auto-created below).
    const parsed = createEventSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid event details', 400);
    }
    const { name, description, startsAt, endsAt, areas, paymentMethod } = parsed.data;
    const capacity = countSlots(areas);
    const slots = buildSlots(areas);

    if (paymentMethod === 'STRIPE' && !isStripeConfigured()) {
        throw new AppError('Card payments are not available right now. Please choose Cash on Delivery.', 503);
    }

    const organizationId = await resolveOrganizationId(userId);

    // Areas and their spaces are created with the event, so an event never exists without its layout.
    const eventId = crypto.randomUUID();
    const event = await prisma.event.create({
        data: {
            id: eventId,
            name,
            organizationId,
            startsAt,
            endsAt,
            description: description ?? null,
            capacity,
            price: calculateEventPrice(startsAt, endsAt, capacity),
            paymentMethod,
            // Cash events wait for a platform admin; card events wait for Stripe.
            paymentStatus: paymentMethod === 'COD' ? 'MANUAL_VERIFICATION' : 'PENDING',
            publicToken: crypto.randomBytes(32).toString('hex'),
            parkingAreas: {
                create: areas.map((area, areaIndex) => ({
                    name: area.name,
                    rowSlotCounts: area.rowSlotCounts,
                    posX: area.posX,
                    posY: area.posY,
                    sortOrder: areaIndex,
                    slots: {
                        create: slots
                            .filter((slot) => slot.areaIndex === areaIndex)
                            .map(({ row, column, label }) => ({ eventId, row, column, label })),
                    },
                })),
            },
        }
    });

    const checkoutUrl = paymentMethod === 'STRIPE'
        ? (await createEventCheckoutSession(event)).url
        : null;

    res.status(201).json({
        status: 'success',
        data: {
            event,
            checkoutUrl
        }
    });
});

export const getEvents = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    if (!userId) {
        throw new AppError('Unauthorized', 401);
    }

    // Events of every organization the user belongs to, plus events they staff.
    const userOrgs = await prisma.organizationMember.findMany({
        where: { userId },
        select: { organizationId: true }
    });
    const orgIds = userOrgs.map((org) => org.organizationId);

    const events = await prisma.event.findMany({
        where: {
            OR: [
                { organizationId: { in: orgIds } },
                { staff: { some: { userId } } },
            ],
        },
        orderBy: { createdAt: 'desc' }
    });

    res.status(200).json({
        status: 'success',
        data: { events }
    });
});

const DASHBOARD_FEED_SIZE = 8;

interface EventStats {
    /** Parking spaces the organiser drew. */
    capacity: number;
    /** Cars inside right now. */
    occupied: number;
    available: number;
    /** Every car that has come in so far, including those that left. */
    totalEntries: number;
    exited: number;
    /** VIPs registered ahead who have not arrived. */
    vipsExpected: number;
    /** Cars inside whose driver number was not confirmed with a code (organiser overrides). */
    unverifiedContacts: number;
    totalIncidents: number;
    escalatedIncidents: number;
    resolvedIncidents: number;
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Plain-language status line for the organizer, derived from the live counts. */
const summarizeEventActivity = (stats: EventStats): string => {
    if (stats.totalEntries === 0) {
        return `No cars have entered yet. ${plural(stats.capacity, 'parking space')} ready; admit cars from the Gate page.`;
    }

    const occupancy = stats.capacity > 0 ? Math.round((stats.occupied / stats.capacity) * 100) : 0;
    const lines = [`Parking: ${stats.occupied} of ${stats.capacity} spaces taken (${occupancy}%), ${stats.exited} cars have left.`];
    if (stats.available === 0) lines.push('The parking is full.');
    if (stats.unverifiedContacts > 0) lines.push(`${plural(stats.unverifiedContacts, 'car')} inside ha${stats.unverifiedContacts === 1 ? 's' : 've'} an unconfirmed driver number.`);

    if (stats.totalIncidents === 0) {
        lines.push('No incidents have been reported.');
        return lines.join(' ');
    }

    const openIncidents = stats.totalIncidents - stats.resolvedIncidents;
    lines.push(`Incidents: ${stats.totalIncidents} reported, ${stats.resolvedIncidents} resolved, ${openIncidents} still open.`);
    if (stats.escalatedIncidents > 0) {
        lines.push(`${plural(stats.escalatedIncidents, 'escalated incident')} need${stats.escalatedIncidents === 1 ? 's' : ''} security attention.`);
    }
    return lines.join(' ');
};

export const getEventDashboard = catchAsync(async (req: Request, res: Response) => {
    const { eventId } = req.params;

    if (!eventId || Array.isArray(eventId)) {
        throw new AppError('Event ID is required', 400);
    }

    const event = await prisma.event.findUnique({
        where: { id: eventId }
    });

    if (!event) {
        throw new AppError('Event not found', 404);
    }

    const [
        capacity,
        occupied,
        totalEntries,
        exited,
        vipsExpected,
        unverifiedContacts,
        totalIncidents,
        escalatedIncidents,
        resolvedIncidents,
        recentEntries,
        recentIncidents,
    ] = await Promise.all([
        prisma.parkingSlot.count({ where: { eventId } }),
        prisma.eventVehicle.count({ where: { eventId, entryStatus: 'ENTERED' } }),
        prisma.eventVehicle.count({ where: { eventId, entryStatus: { in: ['ENTERED', 'EXITED'] } } }),
        prisma.eventVehicle.count({ where: { eventId, entryStatus: 'EXITED' } }),
        prisma.eventVehicle.count({ where: { eventId, entryStatus: 'EXPECTED' } }),
        prisma.eventVehicle.count({ where: { eventId, entryStatus: 'ENTERED', contactVerifiedAt: null } }),
        prisma.eventIncident.count({ where: { eventId } }),
        prisma.eventIncident.count({ where: { eventId, status: 'ESCALATED' } }),
        prisma.eventIncident.count({ where: { eventId, status: 'RESOLVED' } }),
        prisma.eventVehicle.findMany({
            where: { eventId, entryStatus: 'ENTERED' },
            orderBy: { entryTime: 'desc' },
            take: DASHBOARD_FEED_SIZE,
            select: { id: true, vehicleCode: true, plateNumber: true, entryTime: true, slot: { select: { label: true } } },
        }),
        prisma.eventIncident.findMany({
            where: { eventId },
            orderBy: { createdAt: 'desc' },
            take: DASHBOARD_FEED_SIZE,
            select: {
                id: true,
                description: true,
                severity: true,
                status: true,
                createdAt: true,
                eventVehicle: { select: { vehicleCode: true, plateNumber: true, slot: { select: { label: true } } } },
            },
        }),
    ]);

    const stats: EventStats = {
        capacity,
        occupied,
        available: capacity - occupied,
        totalEntries,
        exited,
        vipsExpected,
        unverifiedContacts,
        totalIncidents,
        escalatedIncidents,
        resolvedIncidents
    };

    res.status(200).json({
        status: 'success',
        data: {
            event,
            stats,
            summary: summarizeEventActivity(stats),
            recentEntries,
            recentIncidents,
        }
    });
});

export const getEventIncidents = catchAsync(async (req: Request, res: Response) => {
    const { eventId } = req.params;

    if (!eventId || Array.isArray(eventId)) {
        throw new AppError('Event ID is required', 400);
    }

    const incidents = await prisma.eventIncident.findMany({
        where: { eventId },
        include: {
            eventVehicle: {
                select: { vehicleCode: true, plateNumber: true, eventPhone: true, slot: { select: { label: true } } }
            }
        },
        orderBy: { createdAt: 'desc' }
    });
    
    res.status(200).json({ status: 'success', data: { incidents } });
});

const resolveIncidentSchema = z.object({
    managementNotes: z.string().trim().max(1000, 'Notes must be at most 1000 characters').optional(),
});

const CLOSED_INCIDENT_STATUSES = new Set(['RESOLVED', 'CANCELLED']);

export const resolveEventIncident = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) {
        throw new AppError('Unauthorized', 401);
    }

    const { eventId, incidentId } = req.params;
    if (!eventId || Array.isArray(eventId) || !incidentId || Array.isArray(incidentId)) {
        throw new AppError('Event ID and incident ID are required', 400);
    }

    const parsed = resolveIncidentSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid resolution details', 400);
    }

    const incident = await prisma.eventIncident.findFirst({
        where: { id: incidentId, eventId },
        select: { id: true, status: true },
    });
    if (!incident) {
        throw new AppError('Incident not found', 404);
    }
    if (CLOSED_INCIDENT_STATUSES.has(incident.status)) {
        throw new AppError(`Incident is already ${incident.status.toLowerCase()}`, 409);
    }

    // resolvedBy points at EventStaff; organization members resolve without a staff record.
    const staffMember = await prisma.eventStaff.findFirst({
        where: { eventId, userId },
        select: { id: true },
    });

    const resolved = await prisma.eventIncident.update({
        where: { id: incident.id },
        data: {
            status: 'RESOLVED',
            resolvedAt: new Date(),
            resolvedById: staffMember?.id ?? null,
            managementNotes: parsed.data.managementNotes || null,
        },
        include: {
            eventVehicle: {
                select: { vehicleCode: true, plateNumber: true, eventPhone: true, slot: { select: { label: true } } }
            }
        },
    });

    res.status(200).json({ status: 'success', data: { incident: resolved } });
});

export const getEventStaff = catchAsync(async (req: Request, res: Response) => {
    const { eventId } = req.params;

    if (!eventId || Array.isArray(eventId)) {
        throw new AppError('Event ID is required', 400);
    }

    const staff = await prisma.eventStaff.findMany({
        where: { eventId },
        include: { user: { select: { userName: true } } },
        orderBy: { createdAt: 'desc' }
    });
    res.status(200).json({ status: 'success', data: { staff } });
});

export const createEventStaff = catchAsync(async (req: Request, res: Response) => {
    const { eventId } = req.params;
    const { name, phoneNumber, role, password } = createEventStaffSchema.parse(req.body);

    if (!eventId || Array.isArray(eventId)) {
        throw new AppError('Event ID is required', 400);
    }

    // Staff always get a brand-new account. Attaching an existing user would let an organizer
    // grant access to someone else's account, so a taken phone number is reported instead.
    const existingUser = await prisma.user.findUnique({ where: { phoneNumber }, select: { id: true } });
    if (existingUser) {
        throw new AppError('An account with this phone number already exists. Use a different number for this staff member.', 409);
    }

    // The organizer-chosen temporary password; the username is generated and always unique.
    const passwordHash = await bcrypt.hash(password, 10);
    const userName = await generateUniqueUserName(name);

    // Account and staff entry are created together so a failure never leaves an orphan account.
    const staff = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
            data: {
                displayName: name,
                userName,
                phoneNumber,
                passwordHash,
                systemRole: 'USER' // They are a normal user globally, but event staff locally
            }
        });
        return tx.eventStaff.create({
            data: { eventId, userId: user.id, name, phoneNumber, role },
            include: { user: { select: { userName: true } } }
        });
    });

    res.status(201).json({ status: 'success', data: { staff } });
});

export const getCoreAllEvents = catchAsync(async (req: Request, res: Response) => {
    const events = await prisma.event.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
            organization: { select: { name: true } }
        }
    });

    res.status(200).json({ status: 'success', data: { events } });
});

export const approveEventPayment = catchAsync(async (req: Request, res: Response) => {
    const { eventId } = req.params;

    if (!eventId || Array.isArray(eventId)) {
        throw new AppError('Event ID is required', 400);
    }

    const existing = await prisma.event.findUnique({
        where: { id: eventId },
        select: { startsAt: true, endsAt: true },
    });
    if (!existing) {
        throw new AppError('Event not found', 404);
    }

    // A paid event joins the clock-driven lifecycle; if it has already started it goes live now.
    const event = await prisma.event.update({
        where: { id: eventId },
        data: {
            paymentStatus: 'PAID',
            status: resolveEventStatus({ status: 'UPCOMING', ...existing }),
        }
    });

    res.status(200).json({ status: 'success', data: { event } });
});

// Only the details shown on the settings page are editable; schedule and capacity are priced.
const updateEventSchema = z
    .object({
        name: z.string().trim().min(2, 'Event name must be at least 2 characters').max(120).optional(),
        description: z.string().trim().max(2000).nullable().optional(),
    })
    .strict()
    .refine((changes) => Object.keys(changes).length > 0, { message: 'Nothing to update' });

export const updateEvent = catchAsync(async (req: Request, res: Response) => {
    const { eventId } = req.params;
    if (!eventId || Array.isArray(eventId)) {
        throw new AppError('Event ID is required', 400);
    }

    const parsed = updateEventSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid event details', 400);
    }
    const { name, description } = parsed.data;

    const event = await prisma.event.update({
        where: { id: eventId },
        data: {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description: description || null }),
        },
    });

    res.status(200).json({ status: 'success', data: { event } });
});

const confirmEventPaymentSchema = z.object({
    sessionId: z.string().startsWith('cs_', 'sessionId must be a Stripe Checkout Session id'),
});

export const confirmEventPayment = catchAsync(async (req: Request, res: Response) => {
    const { eventId } = req.params;
    if (!eventId || Array.isArray(eventId)) {
        throw new AppError('Event ID is required', 400);
    }

    const parsed = confirmEventPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid payment confirmation', 400);
    }

    const { alreadyPaid } = await confirmEventCheckout(eventId, parsed.data.sessionId);
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });

    res.status(200).json({
        status: 'success',
        message: alreadyPaid ? 'Event already paid' : 'Payment confirmed',
        data: { event },
    });
});

/** Starts a fresh Stripe Checkout for an unpaid card event (e.g. after the organizer cancelled). */
export const startEventCheckout = catchAsync(async (req: Request, res: Response) => {
    const { eventId } = req.params;
    if (!eventId || Array.isArray(eventId)) {
        throw new AppError('Event ID is required', 400);
    }
    if (!isStripeConfigured()) {
        throw new AppError('Card payments are not available right now.', 503);
    }

    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    if (event.paymentMethod !== 'STRIPE') {
        throw new AppError('This event is paid in cash and approved by PakLink', 400);
    }
    if (event.paymentStatus === 'PAID') {
        throw new AppError('This event is already paid', 400);
    }
    if (event.status === 'CANCELLED' || resolveEventStatus({ ...event, status: 'UPCOMING' }) === 'ENDED') {
        throw new AppError('This event can no longer be paid for', 400);
    }

    const session = await createEventCheckoutSession(event);
    res.status(200).json({ status: 'success', data: { checkoutUrl: session.url } });
});
