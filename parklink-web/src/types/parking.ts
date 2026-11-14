/** A block of the parking layout while the organiser is drawing it (nothing saved yet). */
export interface ParkingAreaDraft {
  /** Stable id for React lists and dragging; never sent to the server. */
  key: string;
  name: string;
  /** Cars per row, e.g. [5, 3, 10]: rows do not have to be the same length. */
  rowSlotCounts: number[];
  posX: number;
  posY: number;
  /** Set for areas that already exist on the server. */
  id?: string;
  /** After payment spaces can only be removed: the row sizes the area was saved with, which a row may not exceed. */
  savedRowSlotCounts?: number[];
}

/** One parking space on the live map. */
export interface ParkingSlotView {
  id: string;
  row: number;
  column: number;
  label: string;
  occupant: { id: string; plateNumber: string; entryTime: string | null; eventPhone: string | null } | null;
}

export interface ParkingAreaView {
  id: string;
  name: string;
  rowSlotCounts: number[];
  posX: number;
  posY: number;
  slots: ParkingSlotView[];
}

export interface ParkingLayout {
  areas: ParkingAreaView[];
  /** True once the event is being paid for: spaces can then only be removed, not added. */
  layoutLocked: boolean;
}
