import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { AppError } from '../../utils/AppError.js';
import crypto from 'crypto';
import { smsWorker } from '../sms/sms.service.js';
import { classifyIncident } from './incident.classifier.js';
import { isEventLive } from '../events/event.lifecycle.js';
import { webAppLink } from '../../config/urls.js';
import pushService from '../push/push.service.js';
import { normalizeSlotLabel } from '../events/parking.layout.js';
import { plateKeyOf } from '../events/plate.util.js';

const vehicleInclude = {
    participant: true,
    slot: { select: { label: true } },
    vehicle: { include: { asset: { include: { user: true } } } },
} as const;

/**
 * The car a reporter means. A parking space ("a307") wins, then a plate; both only match cars that are
 * inside right now. A VIP's pre-issued code keeps working for the organiser who handed those out.
 */
const findParkedVehicle = async (eventId: string, typed: string) => {
    const slotLabel = normalizeSlotLabel(typed);
    if (slotLabel) {
        const bySlot = await prisma.eventVehicle.findFirst({
            where: { eventId, entryStatus: 'ENTERED', slot: { is: { label: slotLabel } } },
            include: vehicleInclude,
        });
        if (bySlot) return bySlot;
    }
    const plateKey = plateKeyOf(typed);
    const byPlate = plateKey
        ? await prisma.eventVehicle.findFirst({ where: { eventId, plateKey, entryStatus: 'ENTERED' }, include: vehicleInclude })
        : null;
    return byPlate ?? prisma.eventVehicle.findUnique({ where: { eventId_vehicleCode: { eventId, vehicleCode: typed } }, include: vehicleInclude });
};

export const createIncident = catchAsync(async (req: Request, res: Response) => {
    const { publicToken } = req.params;
    // `vehicle` is what the reporter typed: a plate, a parking space (A-3-07) or a VIP's code.
    const { vehicle: typedVehicle, vehicleCode, description } = req.body;
    const typed = String(typedVehicle ?? vehicleCode ?? '').trim();
    if (!typed) throw new AppError('Enter the number plate or parking space of the car.', 400);

    if (!publicToken || Array.isArray(publicToken)) {
        throw new AppError('Event token is required', 400);
    }

    const event = await prisma.event.findUnique({
        where: { publicToken }
    });

    // Judge "live" by the clock, not the stored status, so reports open exactly at startsAt.
    if (!event || !isEventLive(event)) {
        throw new AppError('Event not found or not active', 404);
    }

    const eventVehicle = await findParkedVehicle(event.id, typed);
    if (!eventVehicle) {
        throw new AppError('No car inside this event matches that number plate or parking space.', 404);
    }
    const carLabel = eventVehicle.slot ? `${eventVehicle.plateNumber}, parked at ${eventVehicle.slot.label}` : eventVehicle.plateNumber;

    const aiResult = classifyIncident(description);

    // Generate secure tokens for the reporter/driver chat links
    const scannerToken = crypto.randomBytes(32).toString('hex'); // For reporter URL
    const ownerToken = crypto.randomBytes(32).toString('hex');   // For driver URL

    // Create Anonymous Session for the reporter (mirrors contact.service's initiateContact)
    const reporterSession = await prisma.anonymousSession.create({
        data: {
            tokenHash: crypto.createHash('sha256').update(scannerToken).digest('hex')
        }
    });

    // Determine Driver User ID
    const driverOwnerUser = eventVehicle.vehicle?.asset?.user;
    const driverUserId = eventVehicle.participant?.userId || driverOwnerUser?.id;

    // Create QRInteraction to hold the chat
    const interaction = await prisma.qRInteraction.create({
        data: {
            sessionId: reporterSession.id,
            ownerUserId: driverUserId || null,
            type: 'EVENT_INCIDENT',
            status: 'ACTIVE',
            scannerToken,
            ownerToken,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hour expiry
        }
    });

    const incident = await prisma.eventIncident.create({
        data: {
            eventId: event.id,
            eventVehicleId: eventVehicle.id,
            interactionId: interaction.id,
            category: aiResult.category,
            severity: aiResult.severity,
            description,
            aiSummary: aiResult.summary,
            status: 'OPEN',
            responseDeadline: new Date(Date.now() + event.incidentTimeout * 1000),
            driverNotificationStatus: 'PENDING'
        }
    });

    // Resolve driver phone
    const driverPhone = eventVehicle.eventPhone || eventVehicle.participant?.phoneNumber || driverOwnerUser?.phoneNumber;

    if (driverPhone) {
        // Send SMS asynchronously
        const chatUrl = webAppLink(`/contact/o/${interaction.ownerToken}`);
        await smsWorker.enqueue({
            phoneNumber: driverPhone,
            message: `PakLink Event Alert: Issue reported with your vehicle (${carLabel}). Please respond immediately: ${chatUrl}`
        });

        if (driverUserId) {
            pushService.sendPushToUser(driverUserId, {
                title: 'PakLink Event Alert',
                body: `Issue reported with your vehicle (${carLabel}). Tap to respond.`,
                url: `/contact/o/${interaction.ownerToken}`,
            }).catch((err) => console.error('[push] incident notify failed:', err));
        }

        // Update notification status
        await prisma.eventIncident.update({
            where: { id: incident.id },
            data: {
                driverNotifiedAt: new Date(),
                driverNotificationStatus: 'SENT'
            }
        });

        // Delay job logic would ideally go here (using Redis or BullMQ) to check status after incidentTimeout
    } else {
        // No phone found, escalate immediately
        await prisma.eventIncident.update({
            where: { id: incident.id },
            data: {
                status: 'ESCALATED',
                escalatedAt: new Date(),
                escalationReason: 'SMS_FAILED'
            }
        });
    }

    res.status(201).json({
        status: 'success',
        data: {
            incident,
            reporterToken: interaction.scannerToken
        }
    });
});

export const getChatSession = catchAsync(async (req: Request, res: Response) => {
    const { sessionToken } = req.params;

    if (!sessionToken || Array.isArray(sessionToken)) {
        throw new AppError('Session token is required', 400);
    }

    const interaction = await prisma.qRInteraction.findFirst({
        where: {
            OR: [
                { scannerToken: sessionToken },
                { ownerToken: sessionToken }
            ]
        },
        include: { eventIncident: true }
    });

    if (!interaction || !interaction.eventIncident) {
        throw new AppError('Session not found or expired', 404);
    }

    const role = interaction.ownerToken === sessionToken ? 'DRIVER' : 'REPORTER';

    res.status(200).json({
        status: 'success',
        data: {
            role,
            incident: interaction.eventIncident
        }
    });
});
