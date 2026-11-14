import type { HTMLAttributes, ReactNode } from "react";
import { blockSize, SLOT_GAP_PX, SLOT_SIZE_PX } from "@/lib/parking-layout";
import { cn } from "@/lib/utils";

export interface BlockSlot {
  key: string;
  label: string;
  occupied?: boolean;
}

interface ParkingAreaBlockProps {
  name: string;
  /** Spaces per row, top row first. */
  rows: BlockSlot[][];
  posX: number;
  posY: number;
  /** Extra props for the header (the editor puts its drag handlers here). */
  headerProps?: HTMLAttributes<HTMLDivElement>;
  headerExtra?: ReactNode;
  onSlotClick?: (slot: BlockSlot) => void;
  className?: string;
}

/** One area of the parking layout drawn as rows of spaces. Used by the editor and by the live map. */
export function ParkingAreaBlock({ name, rows, posX, posY, headerProps, headerExtra, onSlotClick, className }: ParkingAreaBlockProps) {
  const { width, height } = blockSize(rows.map((row) => row.length));
  return (
    <div
      className={cn("absolute rounded-md border border-line bg-card shadow-sm", className)}
      style={{ left: posX, top: posY, width, height }}
    >
      <div {...headerProps} className={cn("flex h-[30px] items-center justify-between gap-2 px-[10px] text-sm font-semibold text-text", headerProps?.className)}>
        <span className="truncate">{name}</span>
        {headerExtra}
      </div>
      <div className="px-[10px]" style={{ display: "flex", flexDirection: "column", gap: SLOT_GAP_PX }}>
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} style={{ display: "flex", gap: SLOT_GAP_PX }}>
            {row.map((slot) => (
              <button
                key={slot.key}
                type="button"
                title={slot.label}
                aria-label={`${slot.label}${slot.occupied ? ", taken" : ", free"}`}
                disabled={!onSlotClick}
                onClick={() => onSlotClick?.(slot)}
                style={{ width: SLOT_SIZE_PX, height: SLOT_SIZE_PX }}
                className={cn(
                  "rounded-sm border text-[10px] font-medium leading-none",
                  slot.occupied ? "border-red bg-red text-red-ink" : "border-green bg-paper-dim text-green-text",
                  onSlotClick ? "cursor-pointer hover:opacity-80" : "cursor-default",
                )}
              >
                {slot.label.split("-").pop()}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
