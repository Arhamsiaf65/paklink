import { z } from 'zod';

/**
 * Pure rules for an event's parking layout. An event has one or more areas; each area is a set of
 * rows and every row can hold a different number of cars (e.g. 5, then 3, then 10), mirroring the
 * real space. Nothing here touches the database, so it is unit-tested directly.
 */

export const MAX_AREAS = 20;
export const MAX_ROWS_PER_AREA = 50;
export const MAX_SLOTS_PER_ROW = 100;
export const MAX_SLOTS_PER_EVENT = 10_000;
/** Canvas coordinates are only for drawing; this keeps them sane. */
const MAX_CANVAS_COORDINATE = 100_000;

export const parkingAreaSchema = z.object({
    name: z.string().trim().min(1, 'Every parking area needs a name').max(60),
    rowSlotCounts: z
        .array(z.number().int().min(1, 'A row needs at least one space').max(MAX_SLOTS_PER_ROW))
        .min(1, 'An area needs at least one row')
        .max(MAX_ROWS_PER_AREA),
    posX: z.number().int().min(0).max(MAX_CANVAS_COORDINATE).default(0),
    posY: z.number().int().min(0).max(MAX_CANVAS_COORDINATE).default(0),
});

export type ParkingAreaInput = z.infer<typeof parkingAreaSchema>;

export const parkingLayoutSchema = z
    .array(parkingAreaSchema)
    .min(1, 'Add at least one parking area')
    .max(MAX_AREAS, `An event can have at most ${MAX_AREAS} parking areas`)
    .superRefine((areas, context) => {
        const names = new Set<string>();
        for (const area of areas) {
            const key = area.name.toLowerCase();
            if (names.has(key)) context.addIssue({ code: 'custom', message: `Two parking areas are called "${area.name}"` });
            names.add(key);
        }
        if (countSlots(areas) > MAX_SLOTS_PER_EVENT) {
            context.addIssue({ code: 'custom', message: `An event can have at most ${MAX_SLOTS_PER_EVENT} parking spaces` });
        }
    });

export const countSlots = (areas: readonly Pick<ParkingAreaInput, 'rowSlotCounts'>[]): number =>
    areas.reduce((total, area) => total + area.rowSlotCounts.reduce((sum, count) => sum + count, 0), 0);

/** A, B, ... Z, AA, AB, ... for the area at this position. */
export const areaCode = (index: number): string => {
    let code = '';
    let remaining = index;
    do {
        code = String.fromCharCode(65 + (remaining % 26)) + code;
        remaining = Math.floor(remaining / 26) - 1;
    } while (remaining >= 0);
    return code;
};

/** The label people say and type: area A, row 3, space 7 -> "A-3-07". Rows and spaces count from 1. */
export const slotLabel = (areaIndex: number, row: number, column: number): string =>
    `${areaCode(areaIndex)}-${row}-${String(column).padStart(2, '0')}`;

/** Accepts "a307", "A 3 7", "a-3-07" and returns the canonical label, or null when it is not slot-shaped. */
export const normalizeSlotLabel = (input: string): string | null => {
    const match = /^([A-Za-z]{1,3})[\s-]*(\d{1,3})[\s-]+(\d{1,3})$/.exec(input.trim()) ?? /^([A-Za-z]{1,3})[\s-]*(\d)(\d{2})$/.exec(input.trim());
    if (!match) return null;
    const [, code, row, column] = match;
    return `${code!.toUpperCase()}-${Number(row)}-${String(Number(column)).padStart(2, '0')}`;
};

export interface SlotPlan {
    /** Index of the area in the order the organiser listed them (also its A, B, C code). */
    areaIndex: number;
    row: number;
    column: number;
    label: string;
}

/** Every parking space of a layout, in the order cars fill them (area, then row, then column; the gate asks the database for the first free one in that same order). */
export const buildSlots = (areas: readonly Pick<ParkingAreaInput, 'rowSlotCounts'>[]): SlotPlan[] =>
    areas.flatMap((area, areaIndex) =>
        area.rowSlotCounts.flatMap((count, rowIndex) =>
            Array.from({ length: count }, (_, columnIndex) => ({
                areaIndex,
                row: rowIndex + 1,
                column: columnIndex + 1,
                label: slotLabel(areaIndex, rowIndex + 1, columnIndex + 1),
            })),
        ),
    );

/** The layout an organiser saves later: areas that already exist carry their id, new ones do not. */
export const parkingLayoutUpdateSchema = z
    .array(parkingAreaSchema.extend({ id: z.string().min(1).optional() }))
    .min(1, 'Add at least one parking area')
    .max(MAX_AREAS, `An event can have at most ${MAX_AREAS} parking areas`)
    .superRefine((areas, context) => {
        const names = new Set<string>();
        for (const area of areas) {
            const key = area.name.toLowerCase();
            if (names.has(key)) context.addIssue({ code: 'custom', message: `Two parking areas are called "${area.name}"` });
            names.add(key);
        }
        if (countSlots(areas) > MAX_SLOTS_PER_EVENT) {
            context.addIssue({ code: 'custom', message: `An event can have at most ${MAX_SLOTS_PER_EVENT} parking spaces` });
        }
    });

export type ParkingLayoutUpdate = z.infer<typeof parkingLayoutUpdateSchema>;

/**
 * Spaces are priced, so once an event is being paid for (or is paid) the number of spaces can only
 * go down; before that the organiser may redraw freely and the price follows.
 */
export const isLayoutLocked = (paymentStatus: 'PENDING' | 'PAID' | 'MANUAL_VERIFICATION' | 'FAILED'): boolean =>
    paymentStatus === 'PAID' || paymentStatus === 'MANUAL_VERIFICATION';

/** Why a paid event's area cannot change to these row sizes, or null when it only shrinks. */
export const lockedChangeProblem = (areaName: string, existing: readonly number[], next: readonly number[]): string | null => {
    if (next.length > existing.length) return `${areaName}: spaces cannot be added after payment.`;
    const grown = next.findIndex((count, index) => count > (existing[index] ?? 0));
    return grown === -1 ? null : `${areaName}: row ${grown + 1} cannot get more spaces after payment.`;
};

/** Row/column positions that exist in `existing` but not in `next`, i.e. the spaces a change would delete. */
export const removedPositions = (existing: readonly number[], next: readonly number[]): { row: number; column: number }[] =>
    existing.flatMap((count, rowIndex) =>
        Array.from({ length: count }, (_, columnIndex) => ({ row: rowIndex + 1, column: columnIndex + 1 })).filter(
            ({ column }) => column > (next[rowIndex] ?? 0),
        ),
    );
