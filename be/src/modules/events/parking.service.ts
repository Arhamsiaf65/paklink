import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { calculateEventPrice } from './event.pricing.js';
import {
    buildSlots,
    countSlots,
    isLayoutLocked,
    lockedChangeProblem,
    removedPositions,
    areaCode,
    type ParkingLayoutUpdate,
} from './parking.layout.js';

/** The layout with who is in each space, plus whether the number of spaces may still grow. */
export const loadParking = async (eventId: string) => {
    const event = await prisma.event.findUnique({ where: { id: eventId }, select: { paymentStatus: true } });
    if (!event) throw new AppError('Event not found', 404);
    const areas = await prisma.parkingArea.findMany({
        where: { eventId },
        orderBy: { sortOrder: 'asc' },
        include: {
            slots: {
                orderBy: [{ row: 'asc' }, { column: 'asc' }],
                include: { occupant: { select: { id: true, plateNumber: true, entryTime: true, eventPhone: true } } },
            },
        },
    });
    return { areas, layoutLocked: isLayoutLocked(event.paymentStatus) };
};

const temporaryLabel = (id: string) => `~${id}`;

/**
 * Saves a redrawn layout. Names and positions can always change. Before payment the organiser may
 * add, remove and resize areas (the price follows); after payment spaces can only be taken away.
 * A space with a car in it is never removed. Space labels (A-3-07) follow the area's position in
 * the list, so they are rewritten when areas are added or removed before payment.
 */
export const updateParkingLayout = async (eventId: string, submitted: ParkingLayoutUpdate) => {
    await prisma.$transaction(async (tx) => {
        const event = await tx.event.findUnique({
            where: { id: eventId },
            include: { parkingAreas: { orderBy: { sortOrder: 'asc' }, include: { slots: { include: { occupant: { select: { id: true } } } } } } },
        });
        if (!event) throw new AppError('Event not found', 404);
        if (event.status === 'ENDED' || event.status === 'CANCELLED') throw new AppError('This event is over, so its parking cannot change.', 409);

        const locked = isLayoutLocked(event.paymentStatus);
        const existingById = new Map(event.parkingAreas.map((area) => [area.id, area]));
        const unknown = submitted.find((area) => area.id && !existingById.has(area.id));
        if (unknown) throw new AppError(`"${unknown.name}" is not part of this event.`, 400);

        const keptIds = new Set(submitted.flatMap((area) => (area.id ? [area.id] : [])));
        const removedAreas = event.parkingAreas.filter((area) => !keptIds.has(area.id));
        const addedAreas = submitted.filter((area) => !area.id);
        if (locked && (removedAreas.length > 0 || addedAreas.length > 0)) {
            throw new AppError('Areas cannot be added or removed after payment. You can rename, move or shrink them.', 409);
        }

        // Existing areas keep their order after payment; before payment the submitted order wins.
        const ordered = locked ? event.parkingAreas.map((area) => submitted.find((next) => next.id === area.id)!) : submitted;

        for (const next of ordered) {
            const current = next.id ? existingById.get(next.id) : undefined;
            if (!current) continue;
            if (locked) {
                const problem = lockedChangeProblem(current.name, current.rowSlotCounts, next.rowSlotCounts);
                if (problem) throw new AppError(problem, 409);
            }
            for (const { row, column } of removedPositions(current.rowSlotCounts, next.rowSlotCounts)) {
                const slot = current.slots.find((candidate) => candidate.row === row && candidate.column === column);
                if (slot?.occupant) throw new AppError(`${slot.label} has a car in it. Mark it as exited before removing that space.`, 409);
            }
        }
        for (const area of removedAreas) {
            const taken = area.slots.find((slot) => slot.occupant);
            if (taken) throw new AppError(`${area.name} has a car in it (${taken.label}). Mark it as exited before removing the area.`, 409);
        }

        // 1. Delete removed areas and spaces.
        await tx.parkingArea.deleteMany({ where: { id: { in: removedAreas.map((area) => area.id) } } });
        for (const next of ordered) {
            const current = next.id ? existingById.get(next.id) : undefined;
            if (!current) continue;
            const gone = removedPositions(current.rowSlotCounts, next.rowSlotCounts).flatMap(({ row, column }) =>
                current.slots.filter((slot) => slot.row === row && slot.column === column).map((slot) => slot.id),
            );
            if (gone.length > 0) await tx.parkingSlot.deleteMany({ where: { id: { in: gone } } });
        }

        // 2. Free the names and labels that are about to change, so swaps and renumbering never collide.
        const renamed = ordered.filter((next) => next.id && existingById.get(next.id)?.name !== next.name);
        for (const next of renamed) await tx.parkingArea.update({ where: { id: next.id! }, data: { name: temporaryLabel(next.id!) } });
        await tx.$executeRaw`UPDATE "ParkingSlot" SET "label" = '~' || "id" WHERE "eventId" = ${eventId}`;

        // 3. Write every area, creating the missing spaces, then give every space its final label.
        for (const [areaIndex, next] of ordered.entries()) {
            const base = { name: next.name, rowSlotCounts: next.rowSlotCounts, posX: next.posX, posY: next.posY, sortOrder: areaIndex };
            const area = next.id
                ? await tx.parkingArea.update({ where: { id: next.id }, data: base })
                : await tx.parkingArea.create({ data: { eventId, ...base } });

            const have = new Set(
                (await tx.parkingSlot.findMany({ where: { areaId: area.id }, select: { row: true, column: true } })).map(({ row, column }) => `${row}:${column}`),
            );
            const missing = buildSlots([next])
                .filter(({ row, column }) => !have.has(`${row}:${column}`))
                .map(({ row, column }) => ({ eventId, areaId: area.id, row, column, label: temporaryLabel(`${area.id}-${row}-${column}`) }));
            if (missing.length > 0) await tx.parkingSlot.createMany({ data: missing });

            // Same format as slotLabel(): "A-3-07" (the space number has at least two digits).
            await tx.$executeRaw`UPDATE "ParkingSlot"
                SET "label" = ${areaCode(areaIndex)} || '-' || "row" || '-' || CASE WHEN "column" < 10 THEN '0' || "column" ELSE "column"::text END
                WHERE "areaId" = ${area.id}`;
        }

        if (!locked) {
            const capacity = countSlots(ordered);
            await tx.event.update({ where: { id: eventId }, data: { capacity, price: calculateEventPrice(event.startsAt, event.endsAt, capacity) } });
        }
    });
    return loadParking(eventId);
};
