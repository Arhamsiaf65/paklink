import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.js';
import { catchAsync } from '../../utils/catchAsync.js';
import { AppError } from '../../utils/AppError.js';
import { z } from 'zod';
import { pakistaniMobileSchema } from '../../utils/phone.js';
import { confirmEntry, exitVisit, overrideEntry, requestEntry } from './gate.service.js';
import { forgetKnownDriver } from './known-driver.service.js';
import { parkingLayoutUpdateSchema } from './parking.layout.js';
import { loadParking, updateParkingLayout } from './parking.service.js';
import { plateKeyOf } from './plate.util.js';
import { readPlates, type PlateCandidate } from '../ocr/plate-reader.js';

/** Event id from the route; the access middleware already proved the caller may use it. */
const eventIdOf = (req: Request): string => {
    const { eventId } = req.params;
    if (!eventId || Array.isArray(eventId)) throw new AppError('Event ID is required', 400);
    return eventId;
};

const visitInclude = { slot: { select: { label: true } } } as const;

// Pre-registration is for VIPs only; every other car is admitted at the gate.
const registerVipSchema = z.object({
    plateNumber: z.string().trim().min(3, 'Plate number is required'),
    eventPhone: pakistaniMobileSchema.optional(),
    vehicleCode: z.string().trim().min(1).optional(),
    vehicleId: z.string().optional(),
});

export const registerVehicle = catchAsync(async (req: Request, res: Response) => {
    const eventId = eventIdOf(req);
    const { plateNumber, eventPhone, vehicleCode, vehicleId } = registerVipSchema.parse(req.body);

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new AppError('Event not found', 404);

    const plateKey = plateKeyOf(plateNumber);
    const existing = await prisma.eventVehicle.findFirst({ where: { eventId, plateKey, entryStatus: { in: ['EXPECTED', 'ENTERED'] } } });
    if (existing) throw new AppError('This number plate is already registered or inside.', 409);

    const vehicle = await prisma.eventVehicle.create({
        data: {
            eventId,
            plateNumber,
            plateKey,
            vehicleCode: vehicleCode ?? null,
            vehicleId: vehicleId ?? null,
            eventPhone: eventPhone ?? null,
            source: 'VIP_PRE_REGISTERED',
            registrationStatus: 'REGISTERED',
        },
        include: visitInclude,
    });

    res.status(201).json({ status: 'success', data: { vehicle } });
});

export const getVehicles = catchAsync(async (req: Request, res: Response) => {
    const vehicles = await prisma.eventVehicle.findMany({
        where: { eventId: eventIdOf(req) },
        include: visitInclude,
        orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ status: 'success', data: { vehicles } });
});

const entryRequestSchema = z.object({
    plateNumber: z.string().trim().min(1, 'Enter the number plate.'),
    eventPhone: pakistaniMobileSchema.optional(),
    rememberDriver: z.boolean().default(false),
});

export const requestGateEntry = catchAsync(async (req: Request, res: Response) => {
    const outcome = await requestEntry(eventIdOf(req), entryRequestSchema.parse(req.body));
    res.status(200).json({ status: 'success', data: outcome });
});

const confirmEntrySchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, 'The code has 6 digits.').optional() });

export const confirmGateEntry = catchAsync(async (req: Request, res: Response) => {
    const entryId = req.params.entryId;
    if (!entryId || Array.isArray(entryId)) throw new AppError('Entry ID is required', 400);
    const { code } = confirmEntrySchema.parse(req.body);
    const vehicle = await confirmEntry(eventIdOf(req), entryId, code);
    res.status(201).json({ status: 'success', data: { vehicle } });
});

const overrideSchema = z.object({
    plateNumber: z.string().trim().min(1, 'Enter the number plate.'),
    eventPhone: pakistaniMobileSchema.optional(),
    reason: z.string().trim().min(3, 'Say why the code could not be used.').max(200),
});

export const overrideGateEntry = catchAsync(async (req: Request, res: Response) => {
    const vehicle = await overrideEntry(eventIdOf(req), overrideSchema.parse(req.body));
    res.status(201).json({ status: 'success', data: { vehicle } });
});

const exitSchema = z.object({ visitId: z.string().min(1) });

export const exitGate = catchAsync(async (req: Request, res: Response) => {
    const { visitId } = exitSchema.parse(req.body);
    const vehicle = await exitVisit(eventIdOf(req), visitId);
    res.status(200).json({ status: 'success', data: { vehicle } });
});

/** The parking layout with who is in each space, for the live map. */
export const getParking = catchAsync(async (req: Request, res: Response) => {
    res.status(200).json({ status: 'success', data: await loadParking(eventIdOf(req)) });
});

/** Saves a redrawn layout (see updateParkingLayout for what may change after payment). */
export const saveParkingLayout = catchAsync(async (req: Request, res: Response) => {
    const parsed = parkingLayoutUpdateSchema.safeParse(req.body?.areas);
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid parking layout', 400);
    res.status(200).json({ status: 'success', data: await updateParkingLayout(eventIdOf(req), parsed.data) });
});

/** Opened from the "forget me" link in the driver's text message; public, and safe to repeat. */
export const forgetDriver = catchAsync(async (req: Request, res: Response) => {
    const token = req.params.token;
    if (!token || Array.isArray(token)) throw new AppError('Link is not valid', 400);
    await forgetKnownDriver(token);
    res.status(200).json({ status: 'success', data: { forgotten: true } });
});

const digitsOf = (plate: string) => plate.replace(/\D/g, '');
const lettersOf = (plate: string) => plate.toUpperCase().replace(/[^A-Z]/g, '');

type EventVehicleRow = Awaited<ReturnType<typeof prisma.eventVehicle.findMany>>[number];

/**
 * Registered vehicles a plate reading could be. Plates are written many ways ("LEA-4729",
 * "LEA 4729"), so compare digits; when the letters were read too, they settle which of
 * several cars with the same digits it is (LEA-4729 vs LEB-4729).
 */
const vehiclesForPlate = (plate: PlateCandidate, vehicles: EventVehicleRow[]) => {
    const sameNumber = vehicles.filter((vehicle) => digitsOf(vehicle.plateNumber) === plate.digits);
    if (!plate.letters || sameNumber.length <= 1) return sameNumber;
    const sameLetters = sameNumber.filter((vehicle) => lettersOf(vehicle.plateNumber) === plate.letters);
    return sameLetters.length > 0 ? sameLetters : sameNumber;
};

/** Where a scanned plate stands: not seen yet, a VIP we expect, already inside, or more than one candidate. */
type PlateState = 'new' | 'vip-expected' | 'parked' | 'ambiguous';

const plateStateOf = (matches: EventVehicleRow[]): PlateState => {
    if (matches.length === 0) return 'new';
    if (matches.length > 1) return 'ambiguous';
    return matches[0]?.entryStatus === 'ENTERED' ? 'parked' : 'vip-expected';
};

export const scanPlate = catchAsync(async (req: Request, res: Response) => {
    const eventId = eventIdOf(req);
    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) {
        throw new AppError('Image file is required', 400);
    }

    const plates = await readPlates({ buffer: file.buffer, filename: file.originalname });
    const [best] = plates;
    const ocr = best
        ? { success: true, text: best.digits, plate: best.text, confidence: best.confidence, plates }
        : { success: false, error: 'No number plate found in the photo', plates };

    if (!best) {
        return res.status(200).json({ status: 'success', data: { ocr, state: 'new' satisfies PlateState, vehicle: null, matchCount: 0 } });
    }

    // A photo can show several cars; the most confident plate we know about wins. Only cars that are
    // inside or expected count: a car that already left is a new arrival again.
    const known = await prisma.eventVehicle.findMany({
        where: {
            eventId,
            entryStatus: { in: ['EXPECTED', 'ENTERED'] },
            OR: plates.map((plate) => ({ plateNumber: { contains: plate.digits } })),
        },
        include: visitInclude,
    });
    const matches = plates.map((plate) => vehiclesForPlate(plate, known)).find((found) => found.length > 0) ?? [];

    res.status(200).json({
        status: 'success',
        data: { ocr, state: plateStateOf(matches), vehicle: matches.length === 1 ? matches[0] : null, matchCount: matches.length },
    });
});
