import { EVENT_FEES } from "@/constants/pricing";
import type { ParkingAreaDraft } from "@/types/parking";

// These mirror the limits in be/src/modules/events/parking.layout.ts.
export const MAX_AREAS = 20;
export const MAX_ROWS_PER_AREA = 50;
export const MAX_SLOTS_PER_ROW = 100;
export const MAX_SLOTS_PER_EVENT = 10_000;

/** Size of one parking space on the drawing, and the gap between spaces, in pixels. */
export const SLOT_SIZE_PX = 30;
export const SLOT_GAP_PX = 4;
const BLOCK_PADDING_PX = 10;
const BLOCK_HEADER_PX = 30;
const BLOCK_GAP_PX = 16;

export const countSlots = (areas: readonly Pick<ParkingAreaDraft, "rowSlotCounts">[]): number =>
  areas.reduce((total, area) => total + area.rowSlotCounts.reduce((sum, count) => sum + count, 0), 0);

const slotsSpan = (count: number) => count * SLOT_SIZE_PX + Math.max(count - 1, 0) * SLOT_GAP_PX;

/** Width and height of an area's block on the drawing, from its longest row and its number of rows. */
export function blockSize(rowSlotCounts: readonly number[]): { width: number; height: number } {
  const longestRow = Math.max(...rowSlotCounts, 1);
  return {
    width: slotsSpan(longestRow) + 2 * BLOCK_PADDING_PX,
    height: BLOCK_HEADER_PX + slotsSpan(Math.max(rowSlotCounts.length, 1)) + 2 * BLOCK_PADDING_PX,
  };
}

/** The drawing area needed to show every block. */
export function canvasSize(areas: readonly Pick<ParkingAreaDraft, "rowSlotCounts" | "posX" | "posY">[], minimum = { width: 640, height: 320 }) {
  return areas.reduce(
    (size, area) => {
      const block = blockSize(area.rowSlotCounts);
      return { width: Math.max(size.width, area.posX + block.width + BLOCK_GAP_PX), height: Math.max(size.height, area.posY + block.height + BLOCK_GAP_PX) };
    },
    minimum,
  );
}

/** Where a new block goes: below the lowest existing one, so blocks never start on top of each other. */
export function nextAreaPosition(areas: readonly ParkingAreaDraft[]): { posX: number; posY: number } {
  const bottom = areas.reduce((lowest, area) => Math.max(lowest, area.posY + blockSize(area.rowSlotCounts).height), 0);
  return { posX: 0, posY: areas.length === 0 ? 0 : bottom + BLOCK_GAP_PX };
}

/** A, B, ... Z, AA: the letter that starts the labels of the area at this position. */
export function areaCode(index: number): string {
  let code = "";
  let remaining = index;
  do {
    code = String.fromCharCode(65 + (remaining % 26)) + code;
    remaining = Math.floor(remaining / 26) - 1;
  } while (remaining >= 0);
  return code;
}

/** First problem with a layout, in words the organiser can act on; null when it is fine to submit. */
export function layoutProblem(areas: readonly ParkingAreaDraft[]): string | null {
  if (areas.length === 0) return "Add at least one parking area.";
  if (areas.length > MAX_AREAS) return `Use at most ${MAX_AREAS} parking areas.`;
  const names = new Set<string>();
  for (const area of areas) {
    const name = area.name.trim();
    if (!name) return "Give every parking area a name.";
    if (names.has(name.toLowerCase())) return `Two parking areas are called "${name}".`;
    names.add(name.toLowerCase());
    if (area.rowSlotCounts.length === 0) return `${name} needs at least one row.`;
    if (area.rowSlotCounts.length > MAX_ROWS_PER_AREA) return `${name} can have at most ${MAX_ROWS_PER_AREA} rows.`;
    if (area.rowSlotCounts.some((count) => !Number.isInteger(count) || count < 1 || count > MAX_SLOTS_PER_ROW)) {
      return `Every row in ${name} needs between 1 and ${MAX_SLOTS_PER_ROW} spaces.`;
    }
  }
  return countSlots(areas) > MAX_SLOTS_PER_EVENT ? `An event can have at most ${MAX_SLOTS_PER_EVENT} parking spaces.` : null;
}

/** Price in rupees; the server computes the same figure when the event is created. */
export function eventPrice(startsAt: Date, endsAt: Date, capacity: number): number {
  const hours = Math.max((endsAt.getTime() - startsAt.getTime()) / 36e5, 0);
  return Math.round(EVENT_FEES.base + EVENT_FEES.perHour * hours + EVENT_FEES.perVehicle * capacity);
}

export const newAreaDraft = (areas: readonly ParkingAreaDraft[]): ParkingAreaDraft => ({
  key: crypto.randomUUID(),
  name: `Area ${areaCode(areas.length)}`,
  rowSlotCounts: [8, 8],
  ...nextAreaPosition(areas),
});
